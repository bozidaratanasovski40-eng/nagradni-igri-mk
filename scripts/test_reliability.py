import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request
import discover
from reliability import alerts,evidence,health,retry_open
from augment import sitemap

class Reliability(unittest.TestCase):
    def setUp(self):
        self.clean=patch.dict("reliability.cooldowns",{},clear=True)
        self.clean.start()
        self.addCleanup(self.clean.stop)

    @patch("reliability.time.sleep")
    @patch("reliability.urlopen")
    def test_retry(self,send,sleep):
        req=Request("https://example.mk/")
        send.side_effect=[HTTPError(req.full_url,429,"busy",{"Retry-After":"4"},None),TimeoutError(),42]
        with patch("reliability.time.monotonic",side_effect=[0,0,4,6]):
            self.assertEqual(retry_open(req,8),42)
        self.assertEqual(sleep.call_args_list[0].args[0],4)
        self.assertEqual(send.call_count,3)

    @patch("reliability.urlopen")
    def test_no_retry(self,send):
        req=Request("https://example.mk/")
        for code in [403,404,429]:
            send.side_effect=HTTPError(req.full_url,code,"stop",{"Retry-After":"180"},None)
            with self.assertRaises(HTTPError):retry_open(req,8)
        self.assertEqual(send.call_count,3)

    def test_alert(self):
        rows=[{"date":"2027-01-0"+str(i),"failed":["a","b"],"outages":["a"]} for i in (3,2,1)]
        self.assertEqual(alerts(rows),["a"])
        rows[1]["date"]=rows[0]["date"]
        self.assertEqual(alerts(rows),[])
        self.assertEqual(health({"https://a.mk/a":{"error":"x"},"https://a.mk/b":{}}),[])

    def test_score(self):
        g=dict(url="https://a.mk/game",start="2026-11-11",end="2027-01-12",dateSource="https://a.mk/rules",
               check="page mentions promotion",prize="TV",entry="receipt")
        self.assertEqual(evidence(g,{"a.mk"})["score"],95)
        self.assertEqual(evidence(dict(g,check="unavailable"),{"a.mk"})["score"],45)
        self.assertIsNone(evidence(dict(g,kind="result"),{"a.mk"}))

    @patch("discover.policy")
    @patch("discover.allowed")
    def test_fallback(self,read,policy):
        read.side_effect=[TimeoutError(),"<rss/>",'<urlset xmlns="urn:test"><url><loc>https://a.mk/nagradna-igra</loc></url><url><loc>https://b.mk/nagradna-igra</loc></url></urlset>']
        result=discover.inspect(("website","https://a.mk/",""))
        self.assertEqual(list(result["candidates"]),["https://a.mk/nagradna-igra"])
        self.assertIn("error",result)

    @patch("discover.read")
    def test_news(self,read):
        read.side_effect=[TimeoutError(),'<rss><item><title>Наградна игра Скопје</title><link>https://a.mk/1</link></item></rss>']
        self.assertIn("https://a.mk/1",discover.inspect(("Google News","https://news.google.com/","test"))["candidates"])

    @patch("media.run")
    def test_sparse_ocr(self,run):
        import io
        from PIL import Image
        from media import recognize
        buf=io.BytesIO()
        Image.new("RGB",(64,64),"white").save(buf,"PNG")
        run.side_effect=[b"banner",b"01.01.2027 - 31.01.2027"]
        self.assertIn("31.01",recognize(buf.getvalue()))
        self.assertEqual(run.call_count,2)

    @patch("media.run")
    def test_mixed_pdf(self,run):
        import media
        def fake(args,data):
            if args[0]=="pdftotext":return b"A"*80+b"\f \f"
            media.Path(args[-1]+".png").write_bytes(b"image")
        run.side_effect=fake
        with patch("media.recognize",return_value="scanned") as recognize:
            self.assertEqual(media.pdf_blocks(b""),["A"*80,"scanned"])
            recognize.assert_called_once()

    @patch("discover.read_detail")
    def test_rules_time_only_for_matching_period(self,read):
        from types import SimpleNamespace
        page="https://tikves.com.mk/nagradna-igra/"
        rule=page+"rules.pdf"
        article=SimpleNamespace(heading="Наградна игра",images={})
        for year in ("2027","2028"):
            read.side_effect=[(article,[rule],["Наградната игра трае од 15.12.2026 до 15.03.2027."]),
                              (None,[],["Наградната игра трае од 15.12.2026 до 15.03."+year+" година до 23:59:59 часот."])]
            result=discover.check(page)
            self.assertEqual(result['end'],'2027-03-15')
            self.assertEqual(result['dateSource'],rule if year=="2027" else page)
