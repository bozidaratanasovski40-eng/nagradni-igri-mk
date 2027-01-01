"""Resolve campaign entry periods from article text, headings and official rules."""
import re
import unicodedata
from datetime import date
from html.parser import HTMLParser

MONTHS = "јануари февруари март април мај јуни јули август септември октомври ноември декември".split()
EN = "january february march april may june july august september october november december".split()
SR = "januar februar mart april maj jun jul avgust septembar oktobar novembar decembar".split()
SQ = "janar shkurt mars prill maj qershor korrik gusht shtator tetor nëntor dhjetor".split()
MONTH = "(?:" + "|".join(MONTHS + EN + SR + SQ) + ")"
FULL = rf"(?:20\d{{2}}-\d{{2}}-\d{{2}}|\d{{1,2}}[./-]\d{{1,2}}[./-]20\d{{2}}|\d{{1,2}}\.?\s+{MONTH}\s+20\d{{2}})"
START = rf"(?:{FULL}|\d{{1,2}}[./]\d{{1,2}}\.?|\d{{1,2}}\s+{MONTH}|\d{{1,2}})"
TIME = r"(?:\s+(?:во|од|at)\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:часот|часотa|часа|час)?)?"
RANGE = re.compile(rf"(?<![\d./])({START})\.?(?:\s*(?:година|год\.?|г\.))?{TIME}\s*[,;]?\s*(?:[–—-]|(?:па\s+)?(?:с[еѐ]\s+)?до\b|until\b|to\b|deri (?:më|me)\b)\s*({FULL})(?!\d)",re.I)
END = re.compile(rf"(?:(?:рокот за (?:оставање коментари|учество|пријавување) е)|(?:краен рок|пријав(?:и|ување|ете се)|учествувај(?:те)?|играта трае|траење на играта|игра трае|entries close|entry deadline)[^.!?\n]{{0,45}}?(?:до|until|on|:))\s*({FULL})(?!\d)",re.I)
CONTEXT = re.compile(r"рокот за оставање коментари|учество|наградн|игра(?:та)?|промоциј|пријав|учеств|времетраење|период|траење|lojë shpërblyese|nagradna igra|giveaway|promotion|entry period",re.I)
DRAW = re.compile(r"извлекувањ|објавување на добитни|подигнување|подигање|доделување|tërheqja e fituesve|draw date|prize collection",re.I)
WINNER = re.compile(r"^\s*(?:објава (?:на|за) |соопштение за )?добитни|ги (?:објави|извлече) добитни|ја додели главната награда|winners announced",re.I)


def parse_date(token, end=None):
    token=token.lower().strip().rstrip('.')
    if re.fullmatch(r"20\d\d-\d\d-\d\d",token): return date.fromisoformat(token)
    bits=re.split(r"[./\s-]+",token)
    day=int(bits[0])
    if len(bits)>1:
        word=bits[1]
        month=int(word) if word.isdecimal() else (MONTHS+EN+SR+SQ).index(word)%12+1
    else: month=end.month
    year=int(bits[2]) if len(bits)>2 else end.year-int(month>end.month)
    return date(year,month,day)


def fill_title_period(item, *titles):
    """Use campaign titles only if the page and rules gave no deadline."""
    if item.get("end") or item.get("kind") == "result":
        return
    blocks = []
    for title in titles:
        if not title or DRAW.search(title) or WINNER.search(title):
            continue
        blocks.append("Наградна игра: " + " ".join(title.split()))
    dates = period(blocks)
    if dates and (not item.get("start") or item["start"] == dates.get("start")):
        dates["dateExcerpt"] = dates["dateExcerpt"].removeprefix("Наградна игра: ")
        item.update(dates, dateSource=item["url"])


def clean_mk(value):
    value = " ".join(unicodedata.normalize("NFKC", value).replace("\u00ad","").split())
    value = re.sub(r"(?<=\d)\s*[-‐‑–—−]\s*(?:ви|ри|ти|ми|ли|ра|ва|та)\b", "", value, flags=re.I)
    value = re.sub(r"(?<=\d)\s*([./])\s*(?=\d)",r"\1",value)
    value = re.sub(r"(?<=\d)\s*[-‐‑−]\s*(?=\d)","-",value)
    value = re.sub(r"(?<=\d)\.?(?:\s*год(?:ина)?\.?)?\s+(?:па\s+)?(?:с[еѐ]\s+)?(?:заклучно\s+)?до\s+(?:заклучно\s+)?(?:со\s+)?(?=\d)", " до ", value,flags=re.I)
    value = re.sub(r"заклучно\s+со\s+(?=\d)", "до ", value, flags=re.I)
    # Repair OCR lookalikes only inside a complete numeric date.
    return re.sub(r"(?<!\w)[0-9ОOоoIl]{1,2}[./][0-9ОOоoIl]{1,2}[./]2[0ОOоo][0-9ОOоoIl]{2}(?!\d)",
                  lambda m:m[0].translate(str.maketrans("ОOоoIl","000011")),value)

def period(blocks):
    blocks = [clean_mk(b) for b in blocks if b.strip()]
    # Join short fragmented headings only to an adjacent date, never a draw.
    for i,b in enumerate(blocks[:-1]):
        if len(b)<110 and CONTEXT.search(b) and not DRAW.search(b) and re.search(r"(?:од|до|трае|период|игра|учество|рок|е)\s*:?$",b,re.I) and re.match(r"(?:од\s+)?\d",blocks[i+1],re.I):
            blocks[i+1]=b+" "+blocks[i+1]

    # Official rules often include separate dates for accepting claims and collecting prizes.
    duration = [b for b in blocks if re.match(r"\s*(?:времетраење|траење|период на траење) на наградната игра\b", b, re.I)]
    return extract(duration) or extract(blocks)


def extract(blocks):
    choices=[]
    rounds=[]
    # Some sources print explicit Start and End labels on separate lines.
    fields={}
    for label,value in zip(blocks,blocks[1:]):
        role={"početak":"start","почеток":"start","kraj":"end","крај":"end"}.get(label.strip().lower())
        found=re.match(FULL,value.strip(),re.I) if role else None
        if found:
            try: fields[role]=parse_date(found[0]).isoformat()
            except ValueError: pass
    if fields.keys()=={"start","end"} and fields["start"]<=fields["end"]:
        return {**fields,"dateExcerpt":"Период: "+fields["start"]+" — "+fields["end"]}

    for block in blocks:
        text=" ".join(block.split())
        text = re.sub(r"(?<=\d)\s*([./])\s*(?=\d)", r"\1", text)
        # Rules often put a start time and an explanatory clause between both dates.
        long_range=re.search(rf"(?:играта|наградната игра) (?:ќе )?(?:започнува|започне|почнува) (?:на |од )?({FULL}).{{0,90}}?(?:(?:ќе )?трае до|завршува на|ќе заврши на)\s*({FULL})",text,re.I)
        if long_range:
            try:
                start,end=map(parse_date,long_range.groups())
                if start<=end:
                    evidence={"start":start.isoformat(),"end":end.isoformat(),"dateExcerpt":text[long_range.start():long_range.end()+40]}
                    clock=re.match(r"\s*\.?\s*(?:година\s*)?(?:до|во)\s*([01]?\d|2[0-3]):([0-5]\d)",text[long_range.end():],re.I)
                    if clock:evidence["endTime"]=clock.group(1).zfill(2)+":"+clock.group(2)
                    choices.append(evidence)
            except ValueError: pass
        for pattern in (RANGE, END):
            for m in pattern.finditer(text):
                before=text[max(0,m.start()-125):m.start()]
                # Match against the current clause so draw and collection dates stay separate.
                clause=re.split(r"[;!?]|(?<=\.)\s+(?=[А-ШA-Z])",before)[-1]
                is_round=bool(re.search(r"(?:прв|втор|трет|четврт) круг",before,re.I))
                if DRAW.search(clause) or not (is_round or CONTEXT.search(clause+m.group()) or
                    (text==blocks[0] and CONTEXT.search(before))): continue
                try:
                    end=parse_date(m.group(m.lastindex))
                    start=parse_date(m.group(1),end) if pattern is RANGE else None
                except (ValueError,AttributeError): continue
                if start and start>end: continue
                clock=re.match(r"(?:\.|\s)*(?:година\s*)?(?:во|до|at)\s*(\d{1,2}:[0-5]\d)",text[m.end():],re.I)
                evidence={"end":end.isoformat(),"dateExcerpt":text[max(0,m.start()-70):m.end()+30].strip()}
                if start: evidence["start"]=start.isoformat()
                if clock and int(clock[1].split(':')[0])<24: evidence["endTime"]=clock[1].zfill(5)
                if is_round and start: rounds.append(evidence)
                else: choices.append(evidence)
    if rounds and not choices:
        rounds.sort(key=lambda r:r["start"])
        return {"start":rounds[0]["start"],"end":rounds[-1]["end"],"rounds":rounds,
                "dateExcerpt":" · ".join(r["dateExcerpt"] for r in rounds)}
    ends={x["end"] for x in choices}
    starts={x["start"] for x in choices if x.get("start")}
    if len(ends)!=1 or len(starts)>1: return {}
    return max(choices,key=lambda x:("start" in x,"endTime" in x))


class Article(HTMLParser):
    skip={"script","style","nav","footer","header","aside","noscript","form"}
    blocks={"p","div","section","article","main","h1","h2","h3","h4","li","td","tr","br"}
    def __init__(self):
        super().__init__()
        self.ignored=0
        self.section=0
        self.block=[]
        self.content=[]
        self.main=[]
        self.heading=""
        self.in_heading=False
        self.title=""
        self.in_title=False

    def flush(self):
        value=" ".join(" ".join(self.block).split())
        if value:
            self.content.append(value)
            if self.section: self.main.append(value)
        self.block=[]

    def handle_starttag(self,tag,attrs):
        if tag in self.skip: self.ignored+=1
        if self.ignored: return
        if tag in self.blocks:self.flush()
        if tag in ("article","main"):self.section+=1
        if tag=="h1":self.in_heading=True
        if tag=="title":self.in_title=True

    def handle_endtag(self,tag):
        if tag in self.skip:self.ignored=max(self.ignored-1,0);return
        if self.ignored:return
        if tag in self.blocks:self.flush()
        if tag in ("article","main"):self.section=max(0,self.section-1)
        if tag=="h1":self.in_heading=False
        if tag=="title":self.in_title=False

    def handle_data(self,data):
        if self.ignored:return
        self.block.append(data)
        if self.in_heading:self.heading+=data
        if self.in_title:self.title+=data
