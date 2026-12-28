import unittest
from periods import period


class EntryPeriodTests(unittest.TestCase):
    def test_short_start(self):
        self.assertEqual(period(["Новогодишна наградна игра! 11.11-26.12.2026"])["start"], "2026-11-11")

    def test_labelled_dates(self):
        self.assertEqual(period(["Početak","15. decembar 2026.","Kraj","25. decembar 2026."])["end"], "2026-12-25")

    def test_pdf_time(self):
        text="Наградната игра започнува на 06.04.2026 година, во 12:00h на пладне и ќе трае до 22.05.2026 година до 12:00h на пладне."
        result=period([text])
        self.assertEqual((result["end"],result["endTime"]),("2026-05-22","12:00"))

    def test_rounds(self):
        result=period(["Прв круг (14.12-18.12.2026)","Втор круг (21.12-25.12.2026)","Трет круг (28.12-31.12.2026)"])
        self.assertEqual(len(result["rounds"]),3)
        self.assertEqual(result["end"],"2026-12-31")

    def test_draw_is_not_entry_deadline(self):
        self.assertFalse(period(["Наградна игра: Извлекувањето на добитниците е од 11.11 до 12.11.2026."]))

    def test_conflicting_periods(self):
        self.assertFalse(period(["Играта трае до 25 декември 2026.", "Играта трае до 30 декември 2026."]))
