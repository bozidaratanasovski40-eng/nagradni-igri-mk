import unittest
from verify_feed import compare

class Audit(unittest.TestCase):
    def test_deadlines(self):
        game={'end':'2027-01-02','endTime':'18:00'}
        self.assertEqual(compare(game,game),'deadline-match')
        self.assertEqual(compare(game,{'end':'2026-12-31'}),'conflict')
        self.assertEqual(compare(game,dict(game,endTime='17:00')),'conflict')
        self.assertEqual(compare(game,{}),'unconfirmed')
        self.assertEqual(compare(game,{'check':'unavailable'}),'unavailable')

class EntryClauses(unittest.TestCase):
    def test_split(self):
        from reviewed_dates import explicit_dates
        for text,end in [
            (['Период на траење на наградната игра:', '01.02.2026 – 08.03.2026'], '2026-03-08'),
            (['Наградната игра ќе започне од 1.6.2026','и ќе трае до 31.12.2026 година.','Извлекување на 15.01.2027.'],'2026-12-31')]:
            self.assertEqual(explicit_dates(text)['end'],end)

    def test_safe_review(self):
        from reviewed_dates import reviewed_state
        g=dict(url='https://example.mk/',start='2026-01-01',end='2026-02-01')
        g['periodReview']=dict(g,reviewed='2027-01-01')
        for status in ('conflict','unavailable','deadline-match'):
            self.assertEqual(reviewed_state(g,status,'2027-01-01'),status)
        self.assertEqual(reviewed_state(g,'unconfirmed','2027-01-01'),'reviewed-archive')
        self.assertEqual(reviewed_state(g,'unconfirmed','2026-01-20'),'unconfirmed')
        g['url']+='changed'
        self.assertEqual(reviewed_state(g,'unconfirmed','2027-01-01'),'unconfirmed')
