import unittest
from hashlib import sha256
from winner_codes import fingerprints

class Codes(unittest.TestCase):
    def test_codes(self):
        rows=['Добитен код: ab-123','Winning codes','00123','AB-123','Дата на извлекување','14566']
        self.assertEqual(fingerprints(rows), sorted(sha256(s.encode()).hexdigest() for s in ['AB-123','00123']))
    def test_ignore_unrelated(self):
        self.assertEqual(fingerprints(['070123456','01.01.2027','Награда 10000','Код за учество: XXXX']),[])
