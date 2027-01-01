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
