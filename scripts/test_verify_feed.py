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
