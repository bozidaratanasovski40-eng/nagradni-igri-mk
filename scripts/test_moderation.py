import unittest
from periods import period
from moderation import split

class ReviewTests(unittest.TestCase):
    def test_telekabel(self):
        hit=period(['Рокот за оставање коментари е 27 јуни 2025 година, петок, до 12:00 часот, а првото извлекување е на 30 јуни 2025.'])
        self.assertEqual(hit['end'],'2025-06-27')
        self.assertFalse(period(['Извлекување: 29.04.2026']))
    def test_ocr(self):
        for line in ['од О1.11.2О26 заклучно со 14.12.2026','од 1-ви ноември до 14-ти декември 2026','од 01. 11. 2026 до 14. 12. 2026']:
            hit=period(['Наградната игра трае '+line])
            self.assertEqual(hit.get('end'),'2026-12-14',line)
        self.assertEqual(period(['Период на учество:', '01.11.2026 – 14.12.2026'])['start'],'2026-11-01')
    def test_hold(self):
        v,q=split([dict(url='a',end='2027-12-31'),dict(url='b',title='Заврши наградната игра'),dict(url='c'),dict(url='d')],{'b'},{'c':'finished','d':'rejected'})
        self.assertEqual([x['url'] for x in q],['a','b'])
        self.assertEqual(q[1]['suggestedStatus'],'finished')
        self.assertTrue(v[0]['archived'])
