import unittest
from periods import fill_title_period, period


class EntryPeriodTests(unittest.TestCase):
    def test_listing_dates(self):
        for title, start, end in [
            ("Наградна игра “Tuk & Bake Rolls” (01.08-31.08.2026)", "2026-08-01", "2026-08-31"),
            ("ЗА ДОМА И ЗА ТЕБЕ 01.11.2026-14.12.2026", "2026-11-01", "2026-12-14"),
            ("Празници 20.12 – 12.01.2027", "2026-12-20", "2027-01-12"),
        ]:
            item = {"url": "https://example.mk/"}
            fill_title_period(item, title, "Правила")
            self.assertEqual((item["start"], item["end"]), (start, end))

    def test_skip_unrelated_dates(self):
        for title in ["21 година Рамстор", "Објавено 31.12.2026", "Извлекување 01.01-05.01.2027"]:
            item = {"url": "https://example.mk/"}
            fill_title_period(item, title)
            self.assertNotIn("end", item)
        item = {"end": "2027-01-09"}
        fill_title_period(item, "01.01-05.01.2027")
        self.assertEqual(item, {"end": "2027-01-09"})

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
