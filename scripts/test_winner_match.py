import unittest,json
from pathlib import Path
from winner_match import pick,reconcile,REVIEW,key

class Winners(unittest.TestCase):
    def test_review(self):
        rows=[dict(title=g['title'],url=url,kind='result') for url,g in REVIEW['review'].items()]
        self.assertEqual(len(rows),27)
        ram=next(x['campaign'] for x in REVIEW['review'].values() if x.get('campaign','').startswith('https:'))
        rows.append(dict(title='Рамстор',url=ram))
        reconcile(rows,[dict(id='master-dobivka-2026',url='https://stb.com.mk/',title='Мастер добивка')])
        winners=[r for r in rows if r.get('kind')=='result']
        self.assertEqual(len(winners),22)
        self.assertEqual(len({r['relatedTo'] for r in winners}),12)
        self.assertEqual(sum('duplicateOf' not in r for r in winners),18)
        self.assertEqual(sorted(r['drawNumber'] for r in winners if 'drawNumber' in r),list(range(1,7)))
    def test_future(self):
        a=dict(title='Летна авантура Фанта',url='https://example.mk/summer',start='2026-06-01',end='2026-06-30')
        w=dict(title='Добитници од летна авантура Фанта',url='https://www.example.mk/results')
        self.assertEqual(pick(w,[a]),a['url'])
        self.assertIsNone(pick(w,[a,dict(a,url='https://example.mk/other')]))
        self.assertIsNone(pick(dict(w,end='2025-06-30'),[a]))
        self.assertIsNone(pick(dict(w,url='https://other.mk/list'),[a]))
        self.assertEqual(pick(dict(w,url='https://other.mk/list',start=a['start'],end=a['end']),[a]),a['url'])
        self.assertIsNone(pick(dict(w,title='Добитници на наградната игра'),[a]))
    def test_direct_link(self):
        a=dict(title='Кампања',url='https://example.mk/summer',rulesUrl='https://example.mk/rules.pdf',end='2026-06-30')
        w=dict(title='Добитници',url='https://example.mk/results',campaignLinks=[a['rulesUrl']])
        self.assertEqual(pick(w,[a]),a['url'])
        self.assertIsNone(pick(dict(w,end='2027-06-30'),[a]))
        self.assertIsNone(pick(w,[a,dict(a,url='https://example.mk/other')]))
    def test_different_rounds(self):
        self.assertNotEqual(key('https://x.mk/draw?round=1'),key('https://x.mk/draw?round=2'))
