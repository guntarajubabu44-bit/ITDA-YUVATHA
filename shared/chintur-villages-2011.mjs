// Census codes keep villages with duplicate names distinct.
const villageList = (entries) => entries.trim().split(';').map((entry) => {
  const separator = entry.indexOf('|')
  return {
    id: entry.slice(0, separator).trim(),
    name: entry.slice(separator + 1).trim().replace(/\s+/g, ' '),
  }
})

export const chinturVillageData = {
  year: 2011,
  sourceUrl: 'https://censusindia.gov.in/nada/index.php/catalog/42648',
  yetapakaBoundaryNote: 'Yetapaka was not a separate sub-district in 2011; this list uses rural records from the Bhadrachalam sub-district and excludes Bhadrachalam (CT).',
  villagesByMandalId: {
    'chintur-yetapaka': villageList(`
      579013|Madimeru; 579014|Kannaigudem; 579015|Midfordpeta; 579016|Thallagudem;
      579017|Gottugudem; 579018|Fergusanpeta; 579019|Thunikicheruvu; 579020|Sreenivasapuram;
      579021|Lingalapalle; 579022|Ramagopalapuram; 579023|Pattucheera; 579024|Buruguvai;
      579025|Laxmipuram; 579026|Madhavaraopeta; 579027|Gollaguppa; 579028|Bandirevu;
      579029|Chinna Bandirevu; 579030|Rangapuram; 579031|Kannapuram; 579032|Viswapuram;
      579033|Yerraboru; 579034|Kannapuram; 579035|Dammapeta; 579036|Narasingapeta;
      579037|Pitchikalapadu; 579038|Seethampeta; 579039|Chinthalagudem; 579040|Kolanugudem;
      579041|Chandrampalem; 579042|Yetapaka; 579043|Lakshmidevipeta; 579044|Purushothapatnam;
      579045|Seetapuram; 579046|Gundala; 579047|K. Narayanapuram; 579048|Pinapalle;
      579049|Rayanapeta; 579050|Penuballe; 579051|Pandurangapuram; 579052|Yerragunta;
      579053|Chowdavaram; 579054|Chinna Nallakunta; 579055|Nallakunta; 579056|Nellipaka;
      579057|Buttaigudem; 579058|Devarapalle; 579059|Gogubaka; 579060|Gommu Koyagudem;
      579061|Kapavaram; 579062|Kothagudem; 579063|Boddugudem; 579064|Ayyavaripeta;
      579065|Tripura Penta Veedu; 579066|Gollagudem; 579067|Thotapalle; 579068|Kapugampalle;
      579069|Rachagampalle; 579070|Gannavaram; 579071|Rajupeta; 579072|Kistaram;
      579073|Kusumanapalle; 579074|Achuthapuram; 579075|Raghavapuram; 579076|Kondaigudem;
      579077|Chelempalem; 579078|Nallakunta; 579079|Mummadivaru; 579080|Gowridevi Peta;
      579081|Nandigama; 579082|Murumoor; 579083|Bandigumpu; 579084|Doramitta;
      579085|Thottimadugu
    `),
    'chintur-chinturu': villageList(`
      579143|Dongala Jaggaram; 579144|Narsingapeta; 579145|Mallampeta; 579146|Narakonda;
      579147|Alligudem; 579148|Vinayakapuram; 579149|Surakunta; 579150|Katukapalle;
      579151|Maddilameda; 579152|Irkampeta; 579153|Balimela; 579154|Yedugurallapalle;
      579155|Tatilanka; 579156|Uppanapalle; 579157|Uppanapalle Gattu; 579158|Vepala Padu;
      579159|Maddigudem; 579160|Boddugudem; 579161|Pega; 579162|Venkagudem;
      579163|Lachigudem; 579164|Ganganametta; 579165|Sarivela; 579166|Venkatrampuram;
      579167|Ahmmadalipeta; 579168|Burakanakota; 579169|Narayanapuram; 579170|Tummala;
      579171|Narsimhapuram; 579172|Sigannagudem; 579173|Kannapuram; 579174|Palagudem;
      579175|Suddagudem; 579176|Chidumurum; 579177|Chatti; 579178|Kummuru;
      579179|Mallethota; 579180|Ulumuru; 579181|Agraharapu Koderu; 579182|Thummargudem;
      579183|Kondapalle; 579184|Ramannapalem; 579185|Chinna Seethannapalle; 579186|Pedda Seetanapalle;
      579187|Narsingapeta; 579188|Mukkunuru; 579189|Markandeyula Peta; 579190|Chutur;
      579191|Vegithota; 579192|Kolthuru; 579193|Kansuluru; 579194|Kannayagudem;
      579195|Tatiyakulagudem; 579196|Lakshmipuram; 579197|Chintur; 579198|Yerrampeta;
      579199|Pothanapalle; 579200|Stafordpeta; 579201|Ratnapuram; 579202|Kuyuguru;
      579203|Kalleru; 579204|Madugur; 579205|Surannagandi; 579206|Guduru;
      579207|Devarapalle; 579208|Kothapalle; 579209|Vemulrai; 579210|Nelakota;
      579211|Marrimaddi; 579212|Mothugudem; 579213|Choppumamide; 579214|Gondigudem;
      579215|Tulugonda; 579216|Dondagudem; 579217|Sirasanapalle; 579218|Kesaram;
      579219|Gopanapalle; 579220|Yerrakondapakalu; 579221|Lakkavaram; 579222|Thulasipakalu;
      579223|Mittavada; 579224|Lakkagudem; 579225|Chowluru; 579226|Gamallakota;
      579227|Tustigudem; 579228|Chadalavada; 579229|Suravada; 579230|Yeruvada;
      579231|Jalliwada
    `),
    'chintur-kunavaram': villageList(`
      579087|Tekuloddi; 579088|Seetarampuram; 579089|Koderu; 579090|Harvegudem;
      579091|Bojjaraigudem; 579092|Tallagudem; 579093|Regulapadu; 579094|Lingapuram;
      579095|Abicherla; 579096|Kuturugattu; 579097|Kuturu; 579098|Mulluru;
      579099|Bhagavanpuram; 579100|Repaka; 579101|Gandi Kothagudem; 579102|Metta Ramavaram;
      579103|Peddarukur; 579104|Bodunuru; 579105|Byravapatnam; 579106|Chinnarukur;
      579107|Chinarkur; 579108|Walfordpeta; 579109|Kothuru; 579110|Pandirajupalle;
      579111|Paidigudem; 579112|Palluru; 579113|Ayyavarigudem; 579114|Potlavarigudem;
      579115|Kudalipadu; 579116|Dugutta; 579117|Pochavaram; 579118|Gunduvarigudem;
      579119|Chinnapolipaka; 579120|Pedda Polipaka; 579121|Kachavaram; 579122|Tekubaka;
      579123|Narasingapeta; 579124|Karakagudem; 579125|Potlavai; 579126|Venkatayapalem;
      579127|Gommu Ayyavarigudem; 579128|Kumaraswamigudem; 579129|Jaggavaram; 579130|Kondaigudem;
      579131|Gommugudem; 579132|Marrigudem; 579133|Chuchirevula; 579134|Laxmipuram;
      579135|Chuchirevula Gudem; 579136|Turakalagudem; 579137|Lellavai; 579138|Kunavaram;
      579139|Srirampuram; 579140|Venkatrayapalem; 579141|Kondarajupeta; 579142|S.Kothagudem
    `),
    'chintur-vara-ramachandrapuram': villageList(`
      579232|Prathipaka; 579233|Ravigudem; 579234|Venkannagudem; 579235|Koppalle;
      579236|Somulagudem; 579237|Ramavaram; 579238|Choppalle; 579239|Mulakanapalle;
      579240|Kothapeta; 579241|Gollagudem; 579242|Verapapanikunta; 579243|Tellamvari Gudem;
      579244|Gulletiwada; 579245|Kunduluru; 579246|Jallivari Gudem; 579247|Kunjavari Gudem;
      579248|Kannampeta; 579249|Kokkiragudem; 579250|Tekuluru; 579251|Kachavarapu Padu;
      579252|Venkuturu; 579253|Somanamallu; 579254|Kollerupadu; 579255|Venkampalem;
      579256|Chinnamattapalle; 579257|Kannayagudem; 579258|Gundugudem; 579259|Chintharajupalle;
      579260|Gurrampeta; 579261|Ummadivaram; 579262|Nuthigudem; 579263|Peddamattapalle;
      579264|Thammayyapeta; 579265|Pulusumamidi; 579266|Buruguwada; 579267|Annavaram;
      579268|Narayanapuram; 579269|Waddegudem; 579270|Suddagudem; 579271|Rekapalle;
      579272|Thotapalle; 579273|Rajupeta; 579274|Seethampeta; 579275|Kothagudem;
      579276|Sriramgiri; 579277|Chokkanapalle; 579278|Kothuru; 579279|Kalthunuru;
      579280|Jediguppa; 579281|Kottarugommu; 579282|Isunuru; 579283|Mulkapalle;
      579284|Bhimavaram; 579285|Darapalle; 579286|Maredupudi; 579287|Chilakalapalle;
      579288|Ippuru; 579289|Venkata Narasimhapuram; 579290|Pochavaram; 579291|Tummileru;
      579292|Kondepudi; 579293|Kolluru
    `),
  },
}
