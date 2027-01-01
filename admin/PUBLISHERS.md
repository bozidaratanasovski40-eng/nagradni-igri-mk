# Publisher directory · 1 January 2027

See [latest coverage](coverage.json) for the last completed job and [daily discovery](../.github/workflows/discovery.yml) for the schedule. These are monitoring inputs. A successful request alone cannot establish that a campaign is running or eligible in North Macedonia.

## Previous failures

| Brand | Primary source | Previous problem and response |
|---|---|---|
| Кроација Осигурување | [crosig.mk](https://crosig.mk/) | Timeout. Keep insurer URL, search its domain and check local financial news. |
| Нестле | [www.nestle.mk](https://www.nestle.mk/nagradni-igri) | 403. Retain the official campaign page and supplement with Maggi and Ramstore. |
| Нептун | [www.neptun.mk](https://www.neptun.mk/) | 404. Keep the retailer domain in search and check East Gate's store page. |
| Зиа | [zia.mk](https://zia.mk/) | Robots policy. No direct requests to ZIA. Check indexed results and East Gate and City Mall. |
| Сваровски | [www.swarovski.com](https://www.swarovski.com/en_GB-GB/store/0000208416/swarovski-city-mall-skopje) | 403. Check Royal House, the local distributor, alongside the official store. |
| Бургер Кинг | [www.skopjecitymall.mk](https://www.skopjecitymall.mk/lokali/burger-king/) | 429. Keep the backoff and add East Gate as a second location. |
| Анхоч | [www.anhoch.com](https://www.anhoch.com/) | 403. Add the Diamond Mall store page. |
| Кит Го | [spar.mk](https://spar.mk/) | TLS failure on old Kit-Go domain. Use SPAR and preserve Kit-Go aliases. |
| Кожувчанка | [kozuvcanka.com.mk](https://kozuvcanka.com.mk/) | 403. Add the producer’s Sinalco site. |
| Ред Бул | [www.redbull.com](https://www.redbull.com/mk-mk) | 403. Add Lukoil promotions. |
| Киндер | [www.kinder.com](https://www.kinder.com/int/en/) | 404 on the old country path. Use Kinder International and Ferrero. |
| ТТК Банка | [ttk.com.mk](https://ttk.com.mk/) | Timeout. Use the bank’s canonical host plus local financial news. |
| Шаоми | [mi-store.mk](https://mi-store.mk/) | Formerly shared Neptun’s 404. Use Xiaomi Store Macedonia. |
| ДД Стор | [ddstore.mk](https://ddstore.mk/kampanja) | 403. Monitor the campaigns page and search e-commerce coverage. |

## Formerly search-only brands

The daily task retains Macedonian, Latin and Albanian search terms. International sources require local evidence before accepting a link. The local column includes manufacturer country pages and local operators or distributors. One historical dairy domain is kept for indexed searches only, with a separate retailer lookup. Changes to this table do not configure the crawler. Edit [brands.json](../public/brands.json) to change the live list.

| Brand | Website | Scope | Extra sources |
|---|---|---|---|
| Подравка | [podravkagrupa.com](https://podravkagrupa.com/en/market/north-macedonia/) | local · publisher | [supa.mk](https://supa.mk/) |
| Вегета | [vegeta.com](https://vegeta.com/mk/) | local · brand |  |
| Фереро | [www.ferrero.com](https://www.ferrero.com/int/en/) | international · brand |  |
| Нутела | [www.nutella.com](https://www.nutella.com/int/en/) | international · brand |  |
| Рафаело | [www.raffaello.com](https://www.raffaello.com/int/en/about-us) | international · brand |  |
| Фанта | [www.coca-cola.com](https://www.coca-cola.com/mk/mk/brands/fanta) | local · brand |  |
| Спрајт | [www.coca-cola.com](https://www.coca-cola.com/mk/mk/brands/sprite) | local · brand |  |
| Швепс | [www.coca-cola.com](https://www.coca-cola.com/mk/mk/brands/schweppes) | local · brand |  |
| Кокта | [cockta.eu](https://cockta.eu/mk/) | local · brand |  |
| Цедевита | [www.cedevita.com](https://www.cedevita.com/) | international · brand |  |
| Штрумка | [www.grozd.mk](https://www.grozd.mk/grozd/products/) | local · publisher |  |
| Пелистерка | [www.pelisterka.eu](https://www.pelisterka.eu/mk/) | local · brand |  |
| Роса | [www.coca-cola.com](https://www.coca-cola.com/mk/mk/brands/rosa-homolje) | local · brand |  |
| Књаз Милош | [knjaz.rs](https://knjaz.rs/) | international · brand |  |
| Аква Вива | [prilepskapivarnica.com.mk](https://prilepskapivarnica.com.mk/aqua-viva/) | local · publisher |  |
| Здравје Радово | [www.mlekarazdravje.com.mk](https://www.mlekarazdravje.com.mk/) | local · historical-unverified · domain index only | [www.paket.mk](https://www.paket.mk/product/zdrave-radovo-mleko-32-1l) |
| Млекара Бучен Козјак | [bucenkozjak.mk](https://bucenkozjak.mk/) | local · brand | [bucenkozjak.mk](https://bucenkozjak.mk/en/about-us/) |
| Мегле | [meggle.rs](https://meggle.rs/) | international · brand |  |
| Дукат | [dukat.hr](https://dukat.hr/) | international · brand |  |
| Президент | [www.lactalis-international.com](https://www.lactalis-international.com/en/brands/president) | international · publisher |  |
| Брилијант | [vitaminka.com.mk](https://vitaminka.com.mk/products/brili-ant-2/) | local · publisher |  |
| Кристал Велес | [kristal.mk](https://kristal.mk/) | local · brand | [ramstore.com.mk](https://ramstore.com.mk/category/nagradni-igri/) |
| Кодак Македонија | [www.kodak.com](https://www.kodak.com/en/) | international · brand |  |
| Дониа | [donia.com.mk](https://donia.com.mk/) | local · brand |  |
| Горенка | [gorenjka.si](https://gorenjka.si/) | international · brand |  |
| Атлантик Група | [www.atlanticgrupa.com](https://www.atlanticgrupa.com/en/products-and-distribution/our-brands/) | international · publisher |  |
| Најлепше жеље | [www.atlanticgrupa.com](https://www.atlanticgrupa.com/en/products-and-distribution/our-brands/) | international · publisher |  |
| Штарк | [stark.rs](https://stark.rs/) | international · brand | [www.atlanticgrupa.com](https://www.atlanticgrupa.com/en/products-and-distribution/our-brands/) |
| Смоки | [smoki.rs](https://smoki.rs/) | international · brand | [www.atlanticgrupa.com](https://www.atlanticgrupa.com/en/products-and-distribution/our-brands/) |
| Чипс Веј | [chipsway.rs](https://chipsway.rs/) | international · brand |  |
| Лејс | [www.lays.com](https://www.lays.com/) | international · brand | [www.pepsico.rs](https://www.pepsico.rs/who-we-are/about-pepsico-west-balkans) |
| Принглс | [www.pringles.com](https://www.pringles.com/) | international · brand | [www.mars.com](https://www.mars.com/our-brands/mars-snacking) |
| Чио | [www.chio.de](https://www.chio.de/) | international · brand |  |
| Орео | [www.mondelezinternational.com](https://www.mondelezinternational.com/our-brands/oreo/) | international · publisher |  |
| Тоблероне | [www.mondelezinternational.com](https://www.mondelezinternational.com/our-brands/toblerone/) | international · publisher |  |
| Сникерс | [www.snickers.com](https://www.snickers.com/) | international · brand |  |
| Твикс | [www.twix.com](https://www.twix.com/) | international · brand |  |
| Марс | [www.mars.com](https://www.mars.com/our-brands/mars-snacking) | international · publisher |  |
| Нескафе | [www.nestle.mk](https://www.nestle.mk/proizvodi/kafe/nescafe) | local · publisher | [www.nescafe.com](https://www.nescafe.com/coffees/classic) |
| Јакобс | [jacobs.com.mk](https://jacobs.com.mk/) | local · brand |  |
| Лаваца | [www.lavazza.com](https://www.lavazza.com/) | international · brand |  |
| Баркафе | [www.barcaffe.si](https://www.barcaffe.si/) | international · brand |  |
| Јафа Црвенка | [www.jaffa.rs](https://www.jaffa.rs/) | international · brand |  |
| Бекутан | [becutan.mk](https://becutan.mk/) | local · brand | [alkaloid.com.mk](https://alkaloid.com.mk/) |
| Памперс | [www.pampers.com](https://www.pampers.com/) | international · brand |  |
| Виолета | [violeta.com](https://violeta.com/) | international · brand |  |
| Факс | [www.saponia.hr](https://www.saponia.hr/) | international · publisher |  |
| Ариел | [www.ariel.co.uk](https://www.ariel.co.uk/en-gb) | international · brand |  |
| Ленор | [www.lenor.co.uk](https://www.lenor.co.uk/en-gb) | international · brand |  |
| Персил | [www.persil.rs](https://www.persil.rs/) | international · brand |  |
| Силан | [www.henkel.rs](https://www.henkel.rs/brendovi-i-poslovni-sektori/silan-670140) | international · publisher |  |
| Фери | [www.pg.co.uk](https://www.pg.co.uk/brands/) | international · publisher |  |
| Сомат | [www.somat.rs](https://www.somat.rs/) | international · brand |  |
| Финиш | [www.reckitt.com](https://www.reckitt.com/brands/finish/) | international · publisher |  |
| Доместос | [www.unilever.com](https://www.unilever.com/brands/home-care/domestos/) | international · publisher | [ramstore.com.mk](https://ramstore.com.mk/category/nagradni-igri/) |
| Дав | [www.unilever.com](https://www.unilever.com/brands/beauty-wellbeing/dove/) | international · publisher | [ramstore.com.mk](https://ramstore.com.mk/category/nagradni-igri/) |
| Рексона | [www.unilever.com](https://www.unilever.com/brands/personal-care/rexona/) | international · publisher | [ramstore.com.mk](https://ramstore.com.mk/category/nagradni-igri/) |
| Гарниер | [www.garnier.rs](https://www.garnier.rs/) | international · brand |  |
| Лореал | [www.loreal.com](https://www.loreal.com/en/adria-balkan/) | international · brand |  |
| Мејбелин | [www.loreal.com](https://www.loreal.com/en/consumer-products-division/maybelline-new-york/) | international · publisher | [www.dm.mk](https://www.dm.mk/marki/maybelline) |
| Пантен | [pantene.com](https://pantene.com/en-us/) | international · brand |  |
| Жилет | [gillette.com](https://gillette.com/) | international · brand |  |
| Орал-Б | [oralb.com](https://oralb.com/) | international · brand |  |
| Колгејт | [www.colgate.com](https://www.colgate.com/) | international · brand | [awt.mk](https://awt.mk/nagradni-igri/), [ramstore.com.mk](https://ramstore.com.mk/category/nagradni-igri/) |
| Палмолив | [www.colgatepalmolive.com](https://www.colgatepalmolive.com/en-us/brands) | international · publisher | [awt.mk](https://awt.mk/nagradni-igri/), [ramstore.com.mk](https://ramstore.com.mk/category/nagradni-igri/) |
| Еуцерин | [int.eucerin.com](https://int.eucerin.com/) | international · brand |  |
| Ла Рош Позе | [www.laroche-posay.rs](https://www.laroche-posay.rs/) | international · brand |  |
| Хенкел | [www.henkel.com](https://www.henkel.com/) | international · brand |  |
| Унилевер | [www.unilever.com](https://www.unilever.com/) | international · brand | [ramstore.com.mk](https://ramstore.com.mk/category/nagradni-igri/) |
| Проктер и Гембл | [us.pg.com](https://us.pg.com/) | international · brand |  |
| Бош | [bosch-promocii.mk](https://bosch-promocii.mk/) | local · local-partner | [www.bosch-home.com](https://www.bosch-home.com/) |
| Горење | [mk.gorenje.com](https://mk.gorenje.com/) | local · brand | [tehnomarket.com.mk](https://tehnomarket.com.mk/) |
| Беко | [www.beko.com](https://www.beko.com/mk-mk/) | local · brand | [tehnomarket.com.mk](https://tehnomarket.com.mk/) |
| Филипс | [www.philips.com](https://www.philips.com/) | international · brand |  |
| Хајсенс | [mk.hisense.com](https://mk.hisense.com/) | local · brand | [setec.mk](https://setec.mk/hisense-tv-promo) |
| Тефал | [www.tefal.com](https://www.tefal.com/) | international · brand |  |
| ЛГ Електроникс | [www.lgemk-promotions.com](https://www.lgemk-promotions.com/) | local · local-partner |  |
| Хуавеј | [consumer.huawei.com](https://consumer.huawei.com/mk/) | local · brand |  |
| Хонор | [www.honor.com](https://www.honor.com/global/) | international · brand | [www.honor.com](https://www.honor.com/global/support/warranty-policy/mk/) |
| Леново | [www.lenovo.com](https://www.lenovo.com/mk/mk/) | local · brand |  |
| Асус | [www.asus.com](https://www.asus.com/) | international · brand |  |
| Дел Технолоџис | [www.dell.com](https://www.dell.com/en-mk/) | local · brand | [aitonix.mk](https://aitonix.mk/dell/) |
| ХП Македонија | [www.hp.com](https://www.hp.com/) | international · brand |  |
| Сони | [www.sony.com.mk](https://www.sony.com.mk/) | local · brand | [galerija.com.mk](https://galerija.com.mk/) |
| Адидас | [www.adidas.com](https://www.adidas.com/) | international · brand | [www.sportvision.mk](https://www.sportvision.mk/mk/) |
| Најк | [www.nike.com](https://www.nike.com/retail/s/nike-shop-east-gate-mall) | local · local-partner |  |
| Пума | [eu.puma.com](https://eu.puma.com/) | international · brand |  |
| Њу Баланс | [www.newbalance.com](https://www.newbalance.com/) | international · brand | [www.sportvision.mk](https://www.sportvision.mk/mk/proizvodi/new-balance) |
| Џамбо | [vero.com.mk](https://vero.com.mk/mk/marketi/) | local · local-partner | [vero.com.mk](https://vero.com.mk/) |
| Синеплекс | [www.cineplexx.mk](https://www.cineplexx.mk/) | local · brand | [www.skopjecitymall.mk](https://www.skopjecitymall.mk/lokali/cineplexx/) |
| Матица Македонска | [matica.com.mk](https://matica.com.mk/) | local · brand |  |
| Кроација Лајф | [cro.mk](https://cro.mk/) | local · brand | [bankarstvo.mk](https://bankarstvo.mk/) |
| Триглав Осигурување | [www.triglav.mk](https://www.triglav.mk/) | local · brand |  |
| Сава Осигурување | [mk.sava.insure](https://mk.sava.insure/mk-mk/) | local · brand |  |
| Еуролинк | [eurolink.com.mk](https://eurolink.com.mk/) | local · brand |  |
| Иуте | [iute.mk](https://iute.mk/) | local · brand |  |
| Хип | [www.hipp.mk](https://www.hipp.mk/) | local · brand |  |

## Reviewed dates

* [Stopanska Banka · Article 3](https://stb.com.mk/naselenie/karticki/promocii/nagradna-igra-so-mastercard/) sets the entry period at 1 June through 31 December 2026. A draw in January is separate.
* [dm · Max Factor](https://www.dm.mk/marki/max-factor/nagradna-igra-3282862) sets the entry period at 1 February through 8 March 2026.

The verifier stores the automatic result separately. An archived review applies only if the URL and both dates are unchanged and the live result is inconclusive. An outage, conflicting dates or multiple competing entry periods remain visible.
