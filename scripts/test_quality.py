import unittest
from quality import reason, key
from periods import period


class Quality(unittest.TestCase):
    def test_market(self):
        def review(url,title):
            return reason(dict(url=url,title=title))
        self.assertEqual(review('https://www.argeta.com/ba/pravila','Nagradna igra'),'other-market')
        self.assertIsNone(review('https://www.argeta.com/mk/pravila','Наградна игра'))
        self.assertEqual(review('https://news.google.com/a','MK Christmas giveaway'),'missing-local-evidence')
        self.assertIsNone(review('https://news.google.com/a','Skopje giveaway'))

    def test_translations(self):
        self.assertEqual(key('https://pivaraskopje.com.mk/en/prize_game/test/'),key('https://pivaraskopje.com.mk/prize_game/test'))
        self.assertNotEqual(key('https://example.mk/?id=1'),key('https://example.mk/?id=2'))

    def test_rules(self):
        result=period(['Наградната игра ќе започне на 16.11.2026 во 00:00 и ќе трае до 01.03.2027 година во 23:59 часот. Извлекувањето е на 03.03.2027.'])
        self.assertEqual((result['start'],result['end'],result['endTime']),('2026-11-16','2027-03-01','23:59'))

class Publishers(unittest.TestCase):
    def test_routes(self):
        import discover
        jobs={(kind,url) for kind,url,_ in discover.tasks()}
        for b in discover.BRANDS:
            if b.get('website'):
                self.assertIn(('index' if b.get('indexOnly') else 'website',b['website']),jobs)
                for url in b.get('alternates',[]): self.assertIn(('website',url),jobs)
        self.assertTrue(discover.INDEX_ONLY.isdisjoint(discover.DIRECT))

    def test_local_gate(self):
        from unittest.mock import patch
        import discover
        page='<a href="/giveaway">US giveaway</a><a href="/mk/giveaway">Giveaway Skopje</a>'
        with patch('discover.allowed',return_value=page),patch('discover.policy'),patch('discover.dynamic',return_value=page):
            found=discover.inspect(('website','https://www.lays.com/',''))['candidates']
        self.assertEqual(list(found),['https://www.lays.com/mk/giveaway'])

    def test_index_only(self):
        from unittest.mock import patch
        import discover
        with patch('discover.allowed') as direct,patch('discover.read',return_value='<rss/>'):
            result=discover.inspect(('index','https://zia.mk/',''))
        direct.assert_not_called()
        self.assertTrue(result['indexOnly'])
        self.assertEqual(result['indexMatches'],0)

    def test_news_publisher(self):
        from discover import publisher_news
        news='<rss><channel><item><source url="https://www.zia.mk/">ZIA</source><link>https://news.google.com/rss/articles/123</link><title>Наградна игра</title></item></channel></rss>'
        self.assertEqual(len(list(publisher_news(news,'zia.mk'))),1)
        self.assertFalse(list(publisher_news(news.replace('www.zia.mk','www.zia.mk.fake'),'zia.mk')))
