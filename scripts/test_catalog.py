import json
import unittest
from unittest.mock import patch
from catalog import profile,prize_data,enrich
from review_ai import verified,review
import discover


def game(host,title,kind="announcement"):
    return dict(url="https://"+host+"/offer",source=host,title=title,
                start="2026-10-26",end="2026-12-20",kind=kind)


class CatalogueTests(unittest.TestCase):
    def test_profiles(self):
        for host,path in [('ramstore.com.mk','wp-content/uploads/dobitnici.pdf'),
                          ('pivaraskopje.com.mk','prize_game/summer'),
                          ('tikves.com.mk','правила-за-наградна-игра/'),
                          ('stb.com.mk','novosti/prvi-dobitnici'),
                          ('vero.com.mk','letna-nagradna-igra'),
                          ('evropa.com.mk','mk/reshenie-za-nagradna-igra')]:
            self.assertTrue(profile(host,'https://'+host+'/'+path))
            self.assertFalse(profile(host,'https://other.mk/'+path))

    def test_prizes(self):
        rows=prize_data("Вкупниот награден фонд е 5.000 денари: 3 парични награди од 1.000 денари; 2 телефони; купи за 300 денари")
        self.assertEqual(len(rows),2)
        self.assertEqual((rows[0]['quantity'],rows[0]['amountMKD']),(3,1000))
        self.assertEqual(rows[1]['quantity'],2)

    def test_cross_publisher(self):
        a=game("a.mk","Растеме со вас Рамстор")
        b=game("b.mk","Наградна игра Растеме со вас Рамстор")
        c=game("c.mk","Вкуси ја среќата")
        d=game("d.mk","Растеме со вас Рамстор")
        d["end"]="2027-12-20"
        enrich([a,b,c,d],[])
        self.assertEqual(b["duplicateOf"],a["url"])
        for item in [a,c,d]:self.assertNotIn("duplicateOf",item)

    def test_join_and_ambiguity(self):
        g=game("a.mk","Фанта летна авантура")
        g["id"]="fanta"
        w=game("b.mk","Добитници Фанта летна авантура","result")
        r=game("a.mk","Правила за Фанта летна авантура")
        enrich([w,r],[g])
        for row in (w,r):self.assertEqual(row["relatedTo"],"fanta")
        enrich([w],[g,dict(g,id="another")])
        self.assertNotIn("relatedTo",w)

    @patch('review_ai.suggest',return_value={"entry":"Купи две"})
    def test_review(self,mock):
        text="Купи две"
        self.assertEqual(verified(text,{"entry":text,"prize":"TV 42"}),{"entry":text})
        report={"page":{"candidates":{"u":{"reviewText":text}}}}
        cache={}
        review(report,"local",cache)
        review(report,"local",cache)
        mock.assert_called_once()

    @patch("discover.allowed",side_effect=PermissionError("HTTP Error 403"))
    @patch("discover.read",return_value="<rss><item><title>Наградна игра</title><link>https://example.mk/prize</link></item></rss>")
    def test_index_fallback(self,read,allowed):
        row=discover.inspect(("website","https://example.mk/",""))
        self.assertIn("error",row)
        self.assertIn("https://example.mk/prize",row["candidates"])
        allowed.assert_called_once()

    def test_search_coverage(self):
        jobs=discover.tasks()
        for brand in discover.BRANDS:
            self.assertTrue(any(kind=="Google News" and '"'+brand["name"]+'"' in q for kind,_,q in jobs))
        self.assertNotIn("",discover.SITES)

    def test_bank_and_winery(self):
        from catalog import publisher_fields
        entry="За учество испратете СМС на 148811."
        self.assertEqual(publisher_fields("https://tikves.com.mk/offer",[entry])["entry"],entry)
        self.assertFalse(publisher_fields("https://stb.com.mk/offer",[entry]))
        payment="За учество направете трансакција со картичка."
        self.assertEqual(publisher_fields("https://stb.com.mk/offer",[payment])["entry"],payment)
