# Paderu ITDA location data

Paderu registration currently uses the official 2011 Census village directory bundled in `shared/paderu-villages-2011.mjs`: 2,463 villages across the 11 Paderu mandals. The source identifies the historic Visakhapatnam district (code `544`). It does not provide Gram Panchayat-to-village links, so the app lists villages directly after mandal selection and does not claim a Panchayat mapping.

The Paderu mandal mock list also includes nine names supplied by the user in `shared/paderu-villages-2025-additions.mjs`. These supplemental entries are marked as user-provided and have no verified LGD codes; they are not part of the official 2011 counts or a verified 2025 LGD export.

The Rampachodavaram ITDA village directory is in `shared/rampachodavaram-villages-2011.mjs`: 551 Census 2011 villages across the eight mandals. Names and census codes come from the [Census of India 2011 East Godavari District Census Handbook](https://censusindia.gov.in/nada/index.php/catalog/158). Y. Ramavaram's 2011 village codes are split between current Y. Ramavaram (78) and Gurtedu (59) using the current LGD village mapping; the mandal split is confirmed by [Andhra Pradesh G.O. Ms. No. 119 (2026)](https://egazette.servantsofknowledge.in/details/in.gazette.andhra_extraordinary.2026-09-15.663/pdf/). Rampachodavaram is now in Polavaram district; the 2011 Census district code `545` refers to historic East Godavari. This directory lists villages directly and does not claim Gram Panchayat mapping.

Parvathipuram ITDA's 2011 village directory is in `shared/parvathipuram-villages-2011.mjs`: 619 Census villages across the eight sub-plan mandals listed in the [Vizianagaram District ITDA profile](https://vizianagaram.ap.gov.in/itda-profile/). Village names and Census codes come from the [Census of India 2011 Vizianagaram District Census Handbook](https://censusindia.gov.in/nada/index.php/catalog/156). The 2011 Census district code `543` refers to historic Vizianagaram; the mandals now belong to Parvathipuram Manyam district. `shared/parvathipuram-itda-mandals.mjs` exports the mandal records from this dataset. This directory lists villages directly and does not claim Gram Panchayat mapping.

Seethampeta ITDA's 2011 village directory is in `shared/seethampeta-villages-2011.mjs`: 1,110 Census records across the 20 TSP mandals. Names and codes are from the official [Srikakulam Primary Census Abstract village table](https://censusindia.mha.gov.in/nada/index.php/catalog/6733). The listed mandals were in historic Srikakulam district in 2011 (district code `542`); four now belong to Parvathipuram Manyam. Mandal coverage is from the [Seethampeta ITDA governing body document](https://www.scribd.com/document/1068260945/Governing-Body-Meeting-Schedule). This dataset lists Census villages directly and does not claim Gram Panchayat mapping.

K.R. Puram ITDA's 2011 village directory is in `shared/kr-puram-villages-2011.mjs`: 146 Census villages across Buttaigudem, Jeelugumilli, Polavaram, Kukkunuru and Velerupadu. Data comes from the official [West Godavari](https://censusindia.gov.in/nada/index.php/catalog/6737) and [Khammam](https://censusindia.mha.gov.in/nada/index.php/catalog/6732) Primary Census Abstract village tables. Kukkunuru and Velerupadu were in historic Khammam district in the 2011 Census; the mandals are now in Eluru district. The five-mandal ITDA coverage is reported [here](https://www.edexlive.com/amp/story/news/kr-puram-itda-first-in-ap-to-install-cctv-cameras-in-all-tribal-schools). Villages are listed directly and no Gram Panchayat mapping is claimed.

Srisailam ITDA's 2011 village directory is in `shared/srisailam-villages-2011.mjs`: 134 villages in the nine Andhra Pradesh Scheduled/TSP mandals listed in the 2019 [Rajya Sabha answer on Scheduled Areas](https://static.vikaspedia.in/mediastorage/document/2019WCDW_MS16.PDF#page=6). Village names and Census codes come from official [Guntur](https://censusindia.gov.in/nada/index.php/catalog/6739), [Prakasam](https://censusindia.gov.in/nada/index.php/catalog/6740), and [Kurnool](https://censusindia.gov.in/nada/index.php/catalog/6743) Primary Census Abstract tables. Historic Census district codes are Guntur (548), Prakasam (549) and Kurnool (552); current district labels are Palnadu, Prakasam and Nandyal. Older Chenchu-population studies describe a wider historical ITDA reach across the undivided state; this directory follows the 2019 named Andhra Pradesh Scheduled/TSP mandal list.

The seven requested ITDAs use the 31 March 2025 snapshot in `shared/itda-villages-2025.mjs`, sourced from the [Local Government Directory](https://lgdirectory.gov.in/) [March 2025 archive](https://github.com/ramSeraph/opendata/releases/download/lgd-archive-extra1/villages.Mar2025.7z). It contains 3,991 rural village records: Parvathipuram 619, Nellore 1,148, Srisailam 128, K.R. Puram 151, Rampachodavaram 551, Chintur 282 and Seethampeta 1,112. Each village record retains its LGD village code and current district and subdistrict context. These are village lists only; the snapshot does not include a verified Gram Panchayat-to-village mapping. Srisailam remains in the mandal directory with no active rural village records in this snapshot. Rampachodavaram has seven mandals in this snapshot; the later Gurtedu split is represented under Y. Ramavaram as of March 2025.

`paderu_itda_2025.csv` is intentionally not populated until its rows are verified against the official directory. Do not add estimated or sample village names. The seed script stops with an explicit error if this file is missing, empty, has incomplete rows, or does not match the per-mandal counts.

## Official source

Download the latest Andhra Pradesh village and local-body directory from the Ministry of Panchayati Raj [Local Government Directory](https://lgdirectory.gov.in/). Select Andhra Pradesh and Alluri Sitharama Raju district, then export the 2025 village list and the official Gram Panchayat-to-village mapping. The public LGD code search may require CAPTCHA; use its official report/download options or request the export from the Andhra Pradesh Panchayat Raj department. Do not infer a Gram Panchayat mapping from village names alone.

Save the verified combined CSV here as `paderu_itda_2025.csv`, with exactly these required columns (Telugu names may be added as optional columns later):

```csv
mandal,gram_panchayat,village,village_code
```

Each row represents one village and its official Gram Panchayat and mandal. `village_code` must be the official village directory code. Repeat the mandal and Gram Panchayat values for each village they contain. Use UTF-8 encoding.

## Seed

From `Backend/`, set `MONGODB_URI`, apply the one-time index migration, then run:

```sh
npm run migrate:paderu-indexes
npm run seed:paderu
```

The script upserts the Paderu ITDA, mandals, Gram Panchayats, and villages. It verifies all 11 mandal totals before writing data and prints a per-mandal mismatch report instead of seeding if any GP/village counts differ.

The five-row sample CSV is intentionally not included: sample village or Gram Panchayat names would be fabricated. Add only a verified official export.
