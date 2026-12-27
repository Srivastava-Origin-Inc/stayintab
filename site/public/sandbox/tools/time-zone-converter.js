// Places people search for, mapped to time zones. The browser's own list has only the zone names
// (America/Toronto, Asia/Kolkata), about one city each; this adds the large cities, countries
// (split by region where a country has several zones), US states, Canadian provinces, Australian
// states and the usual abbreviations. Every zone named here is checked against the browser's
// rules at start, and the browser's own zone list is added after it, so nothing goes missing.
// Lines are Name|Country|Zone|other names. A zone may list a fallback (Europe/Kyiv,Europe/Kiev).
const TZ_CITIES = `
Toronto|Canada|America/Toronto
Vancouver|Canada|America/Vancouver
Montreal|Canada|America/Toronto|Montréal
Ottawa|Canada|America/Toronto
Calgary|Canada|America/Edmonton
Edmonton|Canada|America/Edmonton
Winnipeg|Canada|America/Winnipeg
Mississauga|Canada|America/Toronto
Brampton|Canada|America/Toronto
Hamilton|Canada|America/Toronto
Quebec City|Canada|America/Toronto|Québec
Halifax|Canada|America/Halifax
Regina|Canada|America/Regina
Saskatoon|Canada|America/Regina
Victoria|Canada|America/Vancouver
Kitchener|Canada|America/Toronto|Waterloo
Windsor|Canada|America/Toronto
St. John's|Canada|America/St_Johns|St Johns
Fredericton|Canada|America/Moncton
Moncton|Canada|America/Moncton
Charlottetown|Canada|America/Halifax
Whitehorse|Canada|America/Whitehorse
Yellowknife|Canada|America/Edmonton
Iqaluit|Canada|America/Iqaluit
New York|United States|America/New_York|NYC,Manhattan,Brooklyn,New York City
Los Angeles|United States|America/Los_Angeles|LA
Chicago|United States|America/Chicago
Houston|United States|America/Chicago
Phoenix|United States|America/Phoenix
Philadelphia|United States|America/New_York
San Antonio|United States|America/Chicago
San Diego|United States|America/Los_Angeles
Dallas|United States|America/Chicago
San Jose|United States|America/Los_Angeles|Silicon Valley
Austin|United States|America/Chicago
Jacksonville|United States|America/New_York
Fort Worth|United States|America/Chicago
Columbus|United States|America/New_York
Charlotte|United States|America/New_York
San Francisco|United States|America/Los_Angeles|SF,Bay Area,Palo Alto,Mountain View,Oakland
Indianapolis|United States|America/Indiana/Indianapolis
Seattle|United States|America/Los_Angeles|Redmond,Bellevue
Denver|United States|America/Denver
Washington, D.C.|United States|America/New_York|Washington DC,DC
Boston|United States|America/New_York
Nashville|United States|America/Chicago
Detroit|United States|America/Detroit
Oklahoma City|United States|America/Chicago
Portland|United States|America/Los_Angeles|Portland Oregon
Las Vegas|United States|America/Los_Angeles
Memphis|United States|America/Chicago
Louisville|United States|America/Kentucky/Louisville
Baltimore|United States|America/New_York
Milwaukee|United States|America/Chicago
Albuquerque|United States|America/Denver
Tucson|United States|America/Phoenix
Sacramento|United States|America/Los_Angeles
Kansas City|United States|America/Chicago
Atlanta|United States|America/New_York
Miami|United States|America/New_York
Orlando|United States|America/New_York
Tampa|United States|America/New_York
Raleigh|United States|America/New_York|Durham,Research Triangle
Minneapolis|United States|America/Chicago|Saint Paul,St Paul
Cleveland|United States|America/New_York
Cincinnati|United States|America/New_York
Pittsburgh|United States|America/New_York
St. Louis|United States|America/Chicago|Saint Louis
New Orleans|United States|America/Chicago
Salt Lake City|United States|America/Denver
Boise|United States|America/Boise
Omaha|United States|America/Chicago
Newark|United States|America/New_York|Jersey City
Richmond|United States|America/New_York
Buffalo|United States|America/New_York
Anchorage|United States|America/Anchorage
Honolulu|United States|Pacific/Honolulu
San Juan|Puerto Rico|America/Puerto_Rico
Mexico City|Mexico|America/Mexico_City|CDMX,Ciudad de Mexico
Guadalajara|Mexico|America/Mexico_City
Monterrey|Mexico|America/Monterrey
Cancún|Mexico|America/Cancun
Tijuana|Mexico|America/Tijuana
Puebla|Mexico|America/Mexico_City
Mérida|Mexico|America/Merida
Guatemala City|Guatemala|America/Guatemala
San Salvador|El Salvador|America/El_Salvador
Tegucigalpa|Honduras|America/Tegucigalpa
Managua|Nicaragua|America/Managua
San José|Costa Rica|America/Costa_Rica
Panama City|Panama|America/Panama
Havana|Cuba|America/Havana
Kingston|Jamaica|America/Jamaica
Santo Domingo|Dominican Republic|America/Santo_Domingo
Port-au-Prince|Haiti|America/Port-au-Prince
Nassau|Bahamas|America/Nassau
Port of Spain|Trinidad and Tobago|America/Port_of_Spain
Bridgetown|Barbados|America/Barbados
Hamilton|Bermuda|Atlantic/Bermuda
Bogotá|Colombia|America/Bogota
Medellín|Colombia|America/Bogota
Cali|Colombia|America/Bogota
Lima|Peru|America/Lima
Quito|Ecuador|America/Guayaquil
Guayaquil|Ecuador|America/Guayaquil
Caracas|Venezuela|America/Caracas
Santiago|Chile|America/Santiago
Buenos Aires|Argentina|America/Argentina/Buenos_Aires
Córdoba|Argentina|America/Argentina/Cordoba
Montevideo|Uruguay|America/Montevideo
Asunción|Paraguay|America/Asuncion
La Paz|Bolivia|America/La_Paz
Santa Cruz|Bolivia|America/La_Paz
São Paulo|Brazil|America/Sao_Paulo
Rio de Janeiro|Brazil|America/Sao_Paulo|Rio
Brasília|Brazil|America/Sao_Paulo
Belo Horizonte|Brazil|America/Sao_Paulo
Porto Alegre|Brazil|America/Sao_Paulo
Curitiba|Brazil|America/Sao_Paulo
Salvador|Brazil|America/Bahia
Recife|Brazil|America/Recife
Fortaleza|Brazil|America/Fortaleza
Manaus|Brazil|America/Manaus
Georgetown|Guyana|America/Guyana
Paramaribo|Suriname|America/Paramaribo
London|United Kingdom|Europe/London
Manchester|United Kingdom|Europe/London
Birmingham|United Kingdom|Europe/London
Edinburgh|United Kingdom|Europe/London
Glasgow|United Kingdom|Europe/London
Liverpool|United Kingdom|Europe/London
Leeds|United Kingdom|Europe/London
Bristol|United Kingdom|Europe/London
Belfast|United Kingdom|Europe/London
Cardiff|United Kingdom|Europe/London
Dublin|Ireland|Europe/Dublin
Cork|Ireland|Europe/Dublin
Lisbon|Portugal|Europe/Lisbon|Lisboa
Porto|Portugal|Europe/Lisbon
Madrid|Spain|Europe/Madrid
Barcelona|Spain|Europe/Madrid
Valencia|Spain|Europe/Madrid
Seville|Spain|Europe/Madrid|Sevilla
Málaga|Spain|Europe/Madrid
Las Palmas|Spain|Atlantic/Canary|Canary Islands,Tenerife
Paris|France|Europe/Paris
Lyon|France|Europe/Paris
Marseille|France|Europe/Paris
Nice|France|Europe/Paris
Toulouse|France|Europe/Paris
Brussels|Belgium|Europe/Brussels|Bruxelles
Antwerp|Belgium|Europe/Brussels
Amsterdam|Netherlands|Europe/Amsterdam
Rotterdam|Netherlands|Europe/Amsterdam
The Hague|Netherlands|Europe/Amsterdam|Den Haag
Eindhoven|Netherlands|Europe/Amsterdam
Luxembourg|Luxembourg|Europe/Luxembourg
Berlin|Germany|Europe/Berlin
Munich|Germany|Europe/Berlin|München
Frankfurt|Germany|Europe/Berlin
Hamburg|Germany|Europe/Berlin
Cologne|Germany|Europe/Berlin|Köln
Stuttgart|Germany|Europe/Berlin
Düsseldorf|Germany|Europe/Berlin
Zurich|Switzerland|Europe/Zurich|Zürich
Geneva|Switzerland|Europe/Zurich|Genève
Basel|Switzerland|Europe/Zurich
Bern|Switzerland|Europe/Zurich
Vienna|Austria|Europe/Vienna|Wien
Rome|Italy|Europe/Rome|Roma
Milan|Italy|Europe/Rome|Milano
Naples|Italy|Europe/Rome
Turin|Italy|Europe/Rome
Florence|Italy|Europe/Rome
Venice|Italy|Europe/Rome
Monaco|Monaco|Europe/Monaco
Valletta|Malta|Europe/Malta
Copenhagen|Denmark|Europe/Copenhagen
Oslo|Norway|Europe/Oslo
Stockholm|Sweden|Europe/Stockholm
Gothenburg|Sweden|Europe/Stockholm
Helsinki|Finland|Europe/Helsinki
Reykjavík|Iceland|Atlantic/Reykjavik
Tallinn|Estonia|Europe/Tallinn
Riga|Latvia|Europe/Riga
Vilnius|Lithuania|Europe/Vilnius
Warsaw|Poland|Europe/Warsaw|Warszawa
Kraków|Poland|Europe/Warsaw
Wrocław|Poland|Europe/Warsaw
Gdańsk|Poland|Europe/Warsaw
Prague|Czechia|Europe/Prague|Praha
Bratislava|Slovakia|Europe/Bratislava
Budapest|Hungary|Europe/Budapest
Ljubljana|Slovenia|Europe/Ljubljana
Zagreb|Croatia|Europe/Zagreb
Belgrade|Serbia|Europe/Belgrade
Sarajevo|Bosnia and Herzegovina|Europe/Sarajevo
Podgorica|Montenegro|Europe/Podgorica
Skopje|North Macedonia|Europe/Skopje
Tirana|Albania|Europe/Tirane
Pristina|Kosovo|Europe/Belgrade
Sofia|Bulgaria|Europe/Sofia
Bucharest|Romania|Europe/Bucharest
Chișinău|Moldova|Europe/Chisinau|Chisinau
Athens|Greece|Europe/Athens
Thessaloniki|Greece|Europe/Athens
Nicosia|Cyprus|Asia/Nicosia
Istanbul|Turkey|Europe/Istanbul
Ankara|Turkey|Europe/Istanbul
Izmir|Turkey|Europe/Istanbul
Kyiv|Ukraine|Europe/Kyiv,Europe/Kiev|Kiev
Lviv|Ukraine|Europe/Kyiv,Europe/Kiev
Odesa|Ukraine|Europe/Kyiv,Europe/Kiev|Odessa
Kharkiv|Ukraine|Europe/Kyiv,Europe/Kiev
Minsk|Belarus|Europe/Minsk
Moscow|Russia|Europe/Moscow
Saint Petersburg|Russia|Europe/Moscow|St Petersburg
Kaliningrad|Russia|Europe/Kaliningrad
Samara|Russia|Europe/Samara
Yekaterinburg|Russia|Asia/Yekaterinburg
Novosibirsk|Russia|Asia/Novosibirsk
Krasnoyarsk|Russia|Asia/Krasnoyarsk
Irkutsk|Russia|Asia/Irkutsk
Vladivostok|Russia|Asia/Vladivostok
Tbilisi|Georgia|Asia/Tbilisi
Yerevan|Armenia|Asia/Yerevan
Baku|Azerbaijan|Asia/Baku
Andorra la Vella|Andorra|Europe/Andorra
Vaduz|Liechtenstein|Europe/Vaduz
Gibraltar|Gibraltar|Europe/Gibraltar
Dubai|United Arab Emirates|Asia/Dubai
Abu Dhabi|United Arab Emirates|Asia/Dubai
Sharjah|United Arab Emirates|Asia/Dubai
Doha|Qatar|Asia/Qatar
Riyadh|Saudi Arabia|Asia/Riyadh
Jeddah|Saudi Arabia|Asia/Riyadh
Mecca|Saudi Arabia|Asia/Riyadh|Makkah
Medina|Saudi Arabia|Asia/Riyadh
Dammam|Saudi Arabia|Asia/Riyadh
Kuwait City|Kuwait|Asia/Kuwait
Manama|Bahrain|Asia/Bahrain
Muscat|Oman|Asia/Muscat
Tehran|Iran|Asia/Tehran
Baghdad|Iraq|Asia/Baghdad
Erbil|Iraq|Asia/Baghdad
Amman|Jordan|Asia/Amman
Beirut|Lebanon|Asia/Beirut
Damascus|Syria|Asia/Damascus
Jerusalem|Israel|Asia/Jerusalem
Tel Aviv|Israel|Asia/Jerusalem
Gaza|Palestine|Asia/Gaza
Ramallah|Palestine|Asia/Hebron
Sanaa|Yemen|Asia/Aden
New Delhi|India|Asia/Kolkata
Delhi|India|Asia/Kolkata
Mumbai|India|Asia/Kolkata|Bombay
Bengaluru|India|Asia/Kolkata|Bangalore
Hyderabad|India|Asia/Kolkata
Chennai|India|Asia/Kolkata|Madras
Kolkata|India|Asia/Kolkata|Calcutta
Pune|India|Asia/Kolkata|Poona
Ahmedabad|India|Asia/Kolkata
Jaipur|India|Asia/Kolkata
Surat|India|Asia/Kolkata
Lucknow|India|Asia/Kolkata
Kanpur|India|Asia/Kolkata
Nagpur|India|Asia/Kolkata
Indore|India|Asia/Kolkata
Bhopal|India|Asia/Kolkata
Patna|India|Asia/Kolkata
Chandigarh|India|Asia/Kolkata
Gurugram|India|Asia/Kolkata|Gurgaon
Noida|India|Asia/Kolkata
Kochi|India|Asia/Kolkata|Cochin
Thiruvananthapuram|India|Asia/Kolkata|Trivandrum
Coimbatore|India|Asia/Kolkata
Visakhapatnam|India|Asia/Kolkata|Vizag
Panaji|India|Asia/Kolkata|Goa
Guwahati|India|Asia/Kolkata
Bhubaneswar|India|Asia/Kolkata
Vadodara|India|Asia/Kolkata|Baroda
Ludhiana|India|Asia/Kolkata
Amritsar|India|Asia/Kolkata
Varanasi|India|Asia/Kolkata|Benares
Mysuru|India|Asia/Kolkata|Mysore
Karachi|Pakistan|Asia/Karachi
Lahore|Pakistan|Asia/Karachi
Islamabad|Pakistan|Asia/Karachi
Rawalpindi|Pakistan|Asia/Karachi
Faisalabad|Pakistan|Asia/Karachi
Peshawar|Pakistan|Asia/Karachi
Dhaka|Bangladesh|Asia/Dhaka|Dacca
Chittagong|Bangladesh|Asia/Dhaka|Chattogram
Colombo|Sri Lanka|Asia/Colombo
Kathmandu|Nepal|Asia/Kathmandu,Asia/Katmandu
Thimphu|Bhutan|Asia/Thimphu
Malé|Maldives|Indian/Maldives|Male
Kabul|Afghanistan|Asia/Kabul
Tashkent|Uzbekistan|Asia/Tashkent
Almaty|Kazakhstan|Asia/Almaty
Astana|Kazakhstan|Asia/Almaty|Nur-Sultan
Bishkek|Kyrgyzstan|Asia/Bishkek
Dushanbe|Tajikistan|Asia/Dushanbe
Ashgabat|Turkmenistan|Asia/Ashgabat
Ulaanbaatar|Mongolia|Asia/Ulaanbaatar|Ulan Bator
Beijing|China|Asia/Shanghai|Peking
Shanghai|China|Asia/Shanghai
Shenzhen|China|Asia/Shanghai
Guangzhou|China|Asia/Shanghai|Canton
Chengdu|China|Asia/Shanghai
Hangzhou|China|Asia/Shanghai
Wuhan|China|Asia/Shanghai
Xi'an|China|Asia/Shanghai|Xian
Chongqing|China|Asia/Shanghai
Tianjin|China|Asia/Shanghai
Nanjing|China|Asia/Shanghai
Suzhou|China|Asia/Shanghai
Hong Kong|Hong Kong|Asia/Hong_Kong
Macau|Macau|Asia/Macau
Taipei|Taiwan|Asia/Taipei
Tokyo|Japan|Asia/Tokyo
Osaka|Japan|Asia/Tokyo
Kyoto|Japan|Asia/Tokyo
Yokohama|Japan|Asia/Tokyo
Nagoya|Japan|Asia/Tokyo
Sapporo|Japan|Asia/Tokyo
Fukuoka|Japan|Asia/Tokyo
Seoul|South Korea|Asia/Seoul
Busan|South Korea|Asia/Seoul
Incheon|South Korea|Asia/Seoul
Pyongyang|North Korea|Asia/Pyongyang
Singapore|Singapore|Asia/Singapore
Kuala Lumpur|Malaysia|Asia/Kuala_Lumpur|KL
Penang|Malaysia|Asia/Kuala_Lumpur|George Town
Kuching|Malaysia|Asia/Kuching
Jakarta|Indonesia|Asia/Jakarta
Surabaya|Indonesia|Asia/Jakarta
Bandung|Indonesia|Asia/Jakarta
Denpasar|Indonesia|Asia/Makassar|Bali
Makassar|Indonesia|Asia/Makassar
Jayapura|Indonesia|Asia/Jayapura
Bangkok|Thailand|Asia/Bangkok
Phuket|Thailand|Asia/Bangkok
Chiang Mai|Thailand|Asia/Bangkok
Ho Chi Minh City|Vietnam|Asia/Ho_Chi_Minh,Asia/Saigon|Saigon,HCMC
Hanoi|Vietnam|Asia/Ho_Chi_Minh,Asia/Saigon
Da Nang|Vietnam|Asia/Ho_Chi_Minh,Asia/Saigon
Phnom Penh|Cambodia|Asia/Phnom_Penh
Vientiane|Laos|Asia/Vientiane
Yangon|Myanmar|Asia/Yangon,Asia/Rangoon|Rangoon
Manila|Philippines|Asia/Manila
Cebu|Philippines|Asia/Manila
Davao|Philippines|Asia/Manila
Bandar Seri Begawan|Brunei|Asia/Brunei
Dili|Timor-Leste|Asia/Dili
Sydney|Australia|Australia/Sydney
Melbourne|Australia|Australia/Melbourne
Brisbane|Australia|Australia/Brisbane
Perth|Australia|Australia/Perth
Adelaide|Australia|Australia/Adelaide
Gold Coast|Australia|Australia/Brisbane
Canberra|Australia|Australia/Sydney
Hobart|Australia|Australia/Hobart
Darwin|Australia|Australia/Darwin
Auckland|New Zealand|Pacific/Auckland
Wellington|New Zealand|Pacific/Auckland
Christchurch|New Zealand|Pacific/Auckland
Suva|Fiji|Pacific/Fiji
Port Moresby|Papua New Guinea|Pacific/Port_Moresby
Nouméa|New Caledonia|Pacific/Noumea
Apia|Samoa|Pacific/Apia
Nukuʻalofa|Tonga|Pacific/Tongatapu|Nukualofa
Hagåtña|Guam|Pacific/Guam|Guam
Papeete|French Polynesia|Pacific/Tahiti|Tahiti
Cairo|Egypt|Africa/Cairo
Alexandria|Egypt|Africa/Cairo
Casablanca|Morocco|Africa/Casablanca
Rabat|Morocco|Africa/Casablanca
Marrakesh|Morocco|Africa/Casablanca|Marrakech
Algiers|Algeria|Africa/Algiers
Tunis|Tunisia|Africa/Tunis
Tripoli|Libya|Africa/Tripoli
Khartoum|Sudan|Africa/Khartoum
Addis Ababa|Ethiopia|Africa/Addis_Ababa
Nairobi|Kenya|Africa/Nairobi
Mombasa|Kenya|Africa/Nairobi
Kampala|Uganda|Africa/Kampala
Dar es Salaam|Tanzania|Africa/Dar_es_Salaam
Kigali|Rwanda|Africa/Kigali
Mogadishu|Somalia|Africa/Mogadishu
Lagos|Nigeria|Africa/Lagos
Abuja|Nigeria|Africa/Lagos
Kano|Nigeria|Africa/Lagos
Accra|Ghana|Africa/Accra
Abidjan|Côte d'Ivoire|Africa/Abidjan
Dakar|Senegal|Africa/Dakar
Bamako|Mali|Africa/Bamako
Douala|Cameroon|Africa/Douala
Yaoundé|Cameroon|Africa/Douala
Kinshasa|DR Congo|Africa/Kinshasa
Lubumbashi|DR Congo|Africa/Lubumbashi
Luanda|Angola|Africa/Luanda
Johannesburg|South Africa|Africa/Johannesburg|Joburg
Cape Town|South Africa|Africa/Johannesburg
Durban|South Africa|Africa/Johannesburg
Pretoria|South Africa|Africa/Johannesburg
Harare|Zimbabwe|Africa/Harare
Lusaka|Zambia|Africa/Lusaka
Maputo|Mozambique|Africa/Maputo
Windhoek|Namibia|Africa/Windhoek
Gaborone|Botswana|Africa/Gaborone
Antananarivo|Madagascar|Indian/Antananarivo
Port Louis|Mauritius|Indian/Mauritius
Victoria|Seychelles|Indian/Mahe
`;
// Countries: Name|Zone|other names. A country with several zones has a line per region.
const TZ_COUNTRIES = `
United States (Eastern)|America/New_York|USA,US,America,United States of America
United States (Central)|America/Chicago|USA,US,America,United States of America
United States (Mountain)|America/Denver|USA,US,America,United States of America
United States (Arizona)|America/Phoenix|USA,US,America
United States (Pacific)|America/Los_Angeles|USA,US,America,United States of America
United States (Alaska)|America/Anchorage|USA,US,America
United States (Hawaii)|Pacific/Honolulu|USA,US,America
Canada (Eastern)|America/Toronto
Canada (Central)|America/Winnipeg
Canada (Saskatchewan)|America/Regina
Canada (Mountain)|America/Edmonton
Canada (Pacific)|America/Vancouver
Canada (Atlantic)|America/Halifax
Canada (Newfoundland)|America/St_Johns
India|Asia/Kolkata|Bharat
United Kingdom|Europe/London|UK,Britain,Great Britain,England,Scotland,Wales,Northern Ireland
Australia (Sydney, Melbourne, Canberra)|Australia/Sydney
Australia (Queensland)|Australia/Brisbane
Australia (South Australia)|Australia/Adelaide
Australia (Northern Territory)|Australia/Darwin
Australia (Western Australia)|Australia/Perth
Australia (Tasmania)|Australia/Hobart
Germany|Europe/Berlin|Deutschland
France|Europe/Paris
Spain|Europe/Madrid|España
Spain (Canary Islands)|Atlantic/Canary
Portugal|Europe/Lisbon
Portugal (Azores)|Atlantic/Azores
Italy|Europe/Rome|Italia
Ireland|Europe/Dublin|Eire
Netherlands|Europe/Amsterdam|Holland
Belgium|Europe/Brussels
Luxembourg|Europe/Luxembourg
Switzerland|Europe/Zurich
Austria|Europe/Vienna
Denmark|Europe/Copenhagen
Norway|Europe/Oslo
Sweden|Europe/Stockholm
Finland|Europe/Helsinki
Iceland|Atlantic/Reykjavik
Estonia|Europe/Tallinn
Latvia|Europe/Riga
Lithuania|Europe/Vilnius
Poland|Europe/Warsaw
Czechia|Europe/Prague|Czech Republic
Slovakia|Europe/Bratislava
Hungary|Europe/Budapest
Slovenia|Europe/Ljubljana
Croatia|Europe/Zagreb
Serbia|Europe/Belgrade
Bosnia and Herzegovina|Europe/Sarajevo|Bosnia
Montenegro|Europe/Podgorica
North Macedonia|Europe/Skopje|Macedonia
Albania|Europe/Tirane
Kosovo|Europe/Belgrade
Bulgaria|Europe/Sofia
Romania|Europe/Bucharest
Moldova|Europe/Chisinau
Greece|Europe/Athens
Cyprus|Asia/Nicosia
Malta|Europe/Malta
Turkey|Europe/Istanbul|Türkiye,Turkiye
Ukraine|Europe/Kyiv,Europe/Kiev
Belarus|Europe/Minsk
Russia (Moscow)|Europe/Moscow|Russian Federation
Russia (Kaliningrad)|Europe/Kaliningrad
Russia (Samara)|Europe/Samara
Russia (Yekaterinburg)|Asia/Yekaterinburg
Russia (Omsk)|Asia/Omsk
Russia (Novosibirsk)|Asia/Novosibirsk
Russia (Krasnoyarsk)|Asia/Krasnoyarsk
Russia (Irkutsk)|Asia/Irkutsk
Russia (Yakutsk)|Asia/Yakutsk
Russia (Vladivostok)|Asia/Vladivostok
Russia (Magadan)|Asia/Magadan
Russia (Kamchatka)|Asia/Kamchatka
Georgia|Asia/Tbilisi
Armenia|Asia/Yerevan
Azerbaijan|Asia/Baku
Andorra|Europe/Andorra
Liechtenstein|Europe/Vaduz
Monaco|Europe/Monaco
San Marino|Europe/San_Marino
Vatican City|Europe/Vatican|Holy See
United Arab Emirates|Asia/Dubai|UAE,Emirates
Qatar|Asia/Qatar
Saudi Arabia|Asia/Riyadh|KSA
Kuwait|Asia/Kuwait
Bahrain|Asia/Bahrain
Oman|Asia/Muscat
Iran|Asia/Tehran|Persia
Iraq|Asia/Baghdad
Jordan|Asia/Amman
Lebanon|Asia/Beirut
Syria|Asia/Damascus
Israel|Asia/Jerusalem
Palestine|Asia/Hebron
Yemen|Asia/Aden
Pakistan|Asia/Karachi
Bangladesh|Asia/Dhaka
Sri Lanka|Asia/Colombo
Nepal|Asia/Kathmandu,Asia/Katmandu
Bhutan|Asia/Thimphu
Maldives|Indian/Maldives
Afghanistan|Asia/Kabul
Uzbekistan|Asia/Tashkent
Kazakhstan|Asia/Almaty
Kyrgyzstan|Asia/Bishkek
Tajikistan|Asia/Dushanbe
Turkmenistan|Asia/Ashgabat
Mongolia|Asia/Ulaanbaatar
China|Asia/Shanghai|PRC,Mainland China
Hong Kong|Asia/Hong_Kong
Macau|Asia/Macau
Taiwan|Asia/Taipei
Japan|Asia/Tokyo|Nippon
South Korea|Asia/Seoul|Korea
North Korea|Asia/Pyongyang|DPRK
Singapore|Asia/Singapore
Malaysia|Asia/Kuala_Lumpur
Indonesia (Western, Jakarta)|Asia/Jakarta
Indonesia (Central, Bali)|Asia/Makassar
Indonesia (Eastern, Papua)|Asia/Jayapura
Thailand|Asia/Bangkok
Vietnam|Asia/Ho_Chi_Minh,Asia/Saigon|Viet Nam
Cambodia|Asia/Phnom_Penh
Laos|Asia/Vientiane
Myanmar|Asia/Yangon,Asia/Rangoon|Burma
Philippines|Asia/Manila
Brunei|Asia/Brunei
Timor-Leste|Asia/Dili|East Timor
New Zealand|Pacific/Auckland|NZ,Aotearoa
Fiji|Pacific/Fiji
Papua New Guinea|Pacific/Port_Moresby|PNG
Samoa|Pacific/Apia
Tonga|Pacific/Tongatapu
Mexico (Central)|America/Mexico_City|México
Mexico (Pacific)|America/Mazatlan
Mexico (Sonora)|America/Hermosillo
Mexico (Baja California)|America/Tijuana
Mexico (Quintana Roo)|America/Cancun
Guatemala|America/Guatemala
El Salvador|America/El_Salvador
Honduras|America/Tegucigalpa
Nicaragua|America/Managua
Costa Rica|America/Costa_Rica
Panama|America/Panama
Belize|America/Belize
Cuba|America/Havana
Jamaica|America/Jamaica
Dominican Republic|America/Santo_Domingo
Haiti|America/Port-au-Prince
Bahamas|America/Nassau
Trinidad and Tobago|America/Port_of_Spain|Trinidad
Barbados|America/Barbados
Puerto Rico|America/Puerto_Rico
Bermuda|Atlantic/Bermuda
Colombia|America/Bogota
Peru|America/Lima
Ecuador|America/Guayaquil
Ecuador (Galápagos)|Pacific/Galapagos
Venezuela|America/Caracas
Chile|America/Santiago
Chile (Easter Island)|Pacific/Easter
Argentina|America/Argentina/Buenos_Aires
Uruguay|America/Montevideo
Paraguay|America/Asuncion
Bolivia|America/La_Paz
Brazil (Brasília)|America/Sao_Paulo|Brasil
Brazil (Amazonas)|America/Manaus|Brasil
Brazil (Acre)|America/Rio_Branco|Brasil
Guyana|America/Guyana
Suriname|America/Paramaribo
Egypt|Africa/Cairo
Morocco|Africa/Casablanca
Algeria|Africa/Algiers
Tunisia|Africa/Tunis
Libya|Africa/Tripoli
Sudan|Africa/Khartoum
Ethiopia|Africa/Addis_Ababa
Kenya|Africa/Nairobi
Uganda|Africa/Kampala
Tanzania|Africa/Dar_es_Salaam
Rwanda|Africa/Kigali
Somalia|Africa/Mogadishu
Nigeria|Africa/Lagos
Ghana|Africa/Accra
Côte d'Ivoire|Africa/Abidjan|Ivory Coast
Senegal|Africa/Dakar
Mali|Africa/Bamako
Cameroon|Africa/Douala
DR Congo (Kinshasa)|Africa/Kinshasa|Democratic Republic of the Congo,Congo
DR Congo (Lubumbashi)|Africa/Lubumbashi|Democratic Republic of the Congo,Congo
Angola|Africa/Luanda
South Africa|Africa/Johannesburg|RSA
Zimbabwe|Africa/Harare
Zambia|Africa/Lusaka
Mozambique|Africa/Maputo
Namibia|Africa/Windhoek
Botswana|Africa/Gaborone
Madagascar|Indian/Antananarivo
Mauritius|Indian/Mauritius
Seychelles|Indian/Mahe
`;
// States and provinces: Name|Country|Zone. States split between zones use their larger part.
const TZ_REGIONS = `
Alabama|United States|America/Chicago
Alaska|United States|America/Anchorage
Arizona|United States|America/Phoenix
Arkansas|United States|America/Chicago
California|United States|America/Los_Angeles
Colorado|United States|America/Denver
Connecticut|United States|America/New_York
Delaware|United States|America/New_York
Florida|United States|America/New_York
Georgia (US state)|United States|America/New_York
Hawaii|United States|Pacific/Honolulu
Idaho|United States|America/Boise
Illinois|United States|America/Chicago
Indiana|United States|America/Indiana/Indianapolis
Iowa|United States|America/Chicago
Kansas|United States|America/Chicago
Kentucky|United States|America/Kentucky/Louisville
Louisiana|United States|America/Chicago
Maine|United States|America/New_York
Maryland|United States|America/New_York
Massachusetts|United States|America/New_York
Michigan|United States|America/Detroit
Minnesota|United States|America/Chicago
Mississippi|United States|America/Chicago
Missouri|United States|America/Chicago
Montana|United States|America/Denver
Nebraska|United States|America/Chicago
Nevada|United States|America/Los_Angeles
New Hampshire|United States|America/New_York
New Jersey|United States|America/New_York
New Mexico|United States|America/Denver
New York State|United States|America/New_York
North Carolina|United States|America/New_York
North Dakota|United States|America/Chicago
Ohio|United States|America/New_York
Oklahoma|United States|America/Chicago
Oregon|United States|America/Los_Angeles
Pennsylvania|United States|America/New_York
Rhode Island|United States|America/New_York
South Carolina|United States|America/New_York
South Dakota|United States|America/Chicago
Tennessee|United States|America/Chicago
Texas|United States|America/Chicago
Utah|United States|America/Denver
Vermont|United States|America/New_York
Virginia|United States|America/New_York
Washington State|United States|America/Los_Angeles
West Virginia|United States|America/New_York
Wisconsin|United States|America/Chicago
Wyoming|United States|America/Denver
Ontario|Canada|America/Toronto
Quebec|Canada|America/Toronto
British Columbia|Canada|America/Vancouver|BC
Alberta|Canada|America/Edmonton
Saskatchewan|Canada|America/Regina
Manitoba|Canada|America/Winnipeg
Nova Scotia|Canada|America/Halifax
New Brunswick|Canada|America/Moncton
Prince Edward Island|Canada|America/Halifax|PEI
Newfoundland and Labrador|Canada|America/St_Johns|Newfoundland
Yukon|Canada|America/Whitehorse
Northwest Territories|Canada|America/Edmonton
Nunavut|Canada|America/Iqaluit
New South Wales|Australia|Australia/Sydney|NSW
Victoria (Australia)|Australia|Australia/Melbourne
Queensland|Australia|Australia/Brisbane
Western Australia|Australia|Australia/Perth
South Australia|Australia|Australia/Adelaide
Tasmania|Australia|Australia/Hobart
Northern Territory|Australia|Australia/Darwin
Australian Capital Territory|Australia|Australia/Sydney|ACT
`;
// Abbreviations and zone names: Short|Meaning|Zone|other names. Ambiguous ones have a line per
// meaning. Most follow daylight saving (EST picks Eastern Time, which is EDT in summer), as
// people use them; GMT and UTC never change.
const TZ_ABBRS = `
ET|Eastern Time (US & Canada)|America/New_York|EST,EDT,Eastern,Eastern Time,Eastern Standard Time
CT|Central Time (US & Canada)|America/Chicago|CST,CDT,Central,Central Time,Central Standard Time
MT|Mountain Time (US & Canada)|America/Denver|MST,MDT,Mountain,Mountain Time,Mountain Standard Time
MST|Mountain Standard Time (Arizona, no daylight saving)|America/Phoenix|Arizona Time
PT|Pacific Time (US & Canada)|America/Los_Angeles|PST,PDT,Pacific,Pacific Time,Pacific Standard Time
AKT|Alaska Time|America/Anchorage|AKST,AKDT,Alaska Time
HST|Hawaii Time|Pacific/Honolulu|Hawaii Time,HAST
AT|Atlantic Time (Canada)|America/Halifax|AST,ADT,Atlantic,Atlantic Time
NT|Newfoundland Time|America/St_Johns|NST,NDT,Newfoundland Time
GMT|Greenwich Mean Time (UTC+0 all year)|UTC|Greenwich,Greenwich Mean Time,Zulu,Z
UTC|Coordinated Universal Time|UTC|Universal Time,Coordinated Universal Time
BST|British Summer Time (UK)|Europe/London|British Time,UK Time
IST|India Standard Time|Asia/Kolkata|India Time,India Standard Time
IST|Irish Standard Time|Europe/Dublin|Irish Time
IST|Israel Standard Time|Asia/Jerusalem|Israel Time,IDT
WET|Western European Time|Europe/Lisbon|WEST,Western European Time
CET|Central European Time|Europe/Paris|CEST,MET,Central European Time,European Time
EET|Eastern European Time|Europe/Athens|EEST,Eastern European Time
MSK|Moscow Time|Europe/Moscow|Moscow Time
GST|Gulf Standard Time|Asia/Dubai|Gulf Time
AST|Arabia Standard Time|Asia/Riyadh|Arabia Time,Arabian Time
PKT|Pakistan Standard Time|Asia/Karachi|Pakistan Time
NPT|Nepal Time|Asia/Kathmandu,Asia/Katmandu|Nepal Time
BDT|Bangladesh Time|Asia/Dhaka|Bangladesh Time
ICT|Indochina Time|Asia/Bangkok|Indochina Time
WIB|Western Indonesia Time|Asia/Jakarta|Indonesia Time
SGT|Singapore Time|Asia/Singapore|Singapore Time
MYT|Malaysia Time|Asia/Kuala_Lumpur|Malaysia Time
PHT|Philippine Time|Asia/Manila|PST Philippines,Philippine Time
HKT|Hong Kong Time|Asia/Hong_Kong|Hong Kong Time
CST|China Standard Time|Asia/Shanghai|China Time,Beijing Time,CCT
JST|Japan Standard Time|Asia/Tokyo|Japan Time
KST|Korea Standard Time|Asia/Seoul|Korea Time
AWST|Australian Western Time|Australia/Perth|AWT
ACST|Australian Central Time (South Australia)|Australia/Adelaide|ACDT,ACT
AEST|Australian Eastern Time|Australia/Sydney|AEDT,AET
NZT|New Zealand Time|Pacific/Auckland|NZST,NZDT,New Zealand Time
SAST|South Africa Standard Time|Africa/Johannesburg|South Africa Time
WAT|West Africa Time|Africa/Lagos|West Africa Time
CAT|Central Africa Time|Africa/Harare|Central Africa Time
EAT|East Africa Time|Africa/Nairobi|East Africa Time
BRT|Brasília Time|America/Sao_Paulo|Brasilia Time,Brazil Time
ART|Argentina Time|America/Argentina/Buenos_Aires|Argentina Time
CLT|Chile Time|America/Santiago|CLST,Chile Time
COT|Colombia Time|America/Bogota|Colombia Time
PET|Peru Time|America/Lima|Peru Time
`;

SIT.mount((app, api) => {
  const { h, msg } = SIT;
  const P = SIT.preset;
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  let zones = [];
  try { zones = Intl.supportedValuesOf('timeZone'); } catch { zones = []; }
  const valid = (z) => { try { new Intl.DateTimeFormat('en', { timeZone: z }); return true; } catch { return false; } };
  const firstValid = (list) => list.split(',').map((z) => z.trim()).find(valid) || null;
  // Lower case, no accents, letters and digits only: "São Paulo", "sao paulo" and "SaoPaulo" match.
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const pad = (n) => String(n).padStart(2, '0');

  // ---------- Places ----------
  // {name, sub, zone, kind, keys: normalized names, words: normalized words of the name}
  const places = [];
  const add = (kind, name, sub, zoneList, aliases) => {
    const zone = firstValid(zoneList || '');
    if (!zone) return;
    const others = (aliases || '').split(',').map((a) => a.trim()).filter(Boolean);
    // Cities also answer to their zone's name (America/Toronto), as the old box did.
    if (kind === 'city') others.push(zone);
    places.push({ kind, name, sub, zone, keys: [name, ...others].map(norm), words: name.split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(norm), country: norm(sub) });
  };
  const lines = (s) => s.trim().split('\n').map((l) => l.split('|'));
  for (const [n, z, a] of lines(TZ_COUNTRIES)) add('country', n, 'Country', z, a);
  for (const [n, c, z, a] of lines(TZ_CITIES)) add('city', n, c, z, a);
  for (const [n, c, z, a] of lines(TZ_REGIONS)) add('region', n, c, z, a);
  for (const [n, m, z, a] of lines(TZ_ABBRS)) add('abbr', n, m, z, a);
  // The browser's zone names, for places not listed above (America/Whitehorse, Pacific/Palau…).
  const continent = { America: 'Americas', Europe: 'Europe', Asia: 'Asia', Africa: 'Africa', Australia: 'Australia', Pacific: 'Pacific', Atlantic: 'Atlantic', Indian: 'Indian Ocean', Antarctica: 'Antarctica', Arctic: 'Arctic' };
  // Browsers name some zones by their old names (Asia/Calcutta, Europe/Kiev): those, and any whose
  // city is already listed under another name, are left out.
  const canon = (z) => { try { return new Intl.DateTimeFormat('en', { timeZone: z }).resolvedOptions().timeZone; } catch { return z; } };
  const listed = new Set(places.flatMap((p) => [p.zone, canon(p.zone)]));
  const known = new Set(places.flatMap((p) => p.keys));
  for (const z of zones) {
    if (listed.has(z) || listed.has(canon(z)) || z.startsWith('Etc/') || !z.includes('/')) continue;
    const city = z.split('/').pop().replace(/_/g, ' ');
    if (known.has(norm(city))) continue;
    add('zone', city, `${continent[z.split('/')[0]] || z.split('/')[0]} · ${z}`, z, z);
  }
  add('abbr', 'UTC', 'Coordinated Universal Time', 'UTC', '');
  // The name shown for a zone with no name given (your own zone, a preset): its main city.
  const byZone = {};
  for (const p of places) if (p.kind === 'city' && !byZone[p.zone]) byZone[p.zone] = p;
  const placeFor = (z) => byZone[z] || places.find((p) => p.zone === z) || { name: z.split('/').pop().replace(/_/g, ' '), sub: z, zone: z, kind: 'zone' };
  // On cards and in the planner: the place's name, or what an abbreviation stands for.
  const title = (p) => (p.kind === 'abbr' ? p.sub.replace(/\s*\(.*\)$/, '') : p.name);
  const label = (p) => (p.kind === 'city' || p.kind === 'region' ? `${p.name}, ${p.sub}` : p.kind === 'abbr' ? `${p.name} · ${p.sub}` : p.name);

  // Best matches first: the whole name, then the start of the name, then the start of a word in
  // it, then other names; typing a country also lists its cities. "+5:30", "UTC-4" or "GMT+1"
  // lists the places at that offset on the chosen date.
  const POPULAR = ['New York', 'Los Angeles', 'Chicago', 'Toronto', 'Vancouver', 'London', 'Paris', 'Berlin', 'Dubai', 'India', 'Singapore', 'Hong Kong', 'Tokyo', 'Sydney', 'São Paulo', 'Mexico City'];
  const popular = POPULAR.map((n) => places.find((p) => p.name === n)).filter(Boolean);
  const search = (text, at) => {
    const q = norm(text);
    if (!q) return popular;
    const off = text.trim().match(/^(?:utc|gmt)?\s*([+\-−])\s*(\d{1,2})(?:[:.]?(\d{2}))?$/i);
    if (off) {
      const mins = (off[1] === '+' ? 1 : -1) * (+off[2] * 60 + +(off[3] || 0));
      const seen = new Set();
      return places.filter((p) => p.kind !== 'zone' && offsetMin(at, p.zone) === mins && !seen.has(p.name) && seen.add(p.name)).slice(0, 60);
    }
    const kindRank = { abbr: 0, country: 1, city: 2, region: 3, zone: 4 };
    const scored = [];
    places.forEach((p, i) => {
      let s = 0;
      if (p.keys[0] === q) s = 100;
      else if (p.keys.includes(q)) s = 95;
      else if (p.keys[0].startsWith(q)) s = 80;
      else if (p.words.some((w) => w.startsWith(q))) s = 70;
      else if (p.keys.some((k) => k.startsWith(q))) s = 60;
      else if (p.kind === 'city' && p.country === q) s = 50;
      else if (q.length >= 3 && p.keys.some((k) => k.includes(q))) s = 40;
      else if (p.kind === 'city' && q.length >= 3 && p.country.startsWith(q)) s = 30;
      // The places most people mean come first among equal matches ("par": Paris, then Paraguay).
      if (s && popular.includes(p)) s += 5;
      if (s) scored.push([s, kindRank[p.kind], i, p]);
    });
    scored.sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2]);
    return scored.slice(0, 60).map((x) => x[3]);
  };

  // ---------- Time arithmetic ----------
  // Wall-clock parts of an instant in a zone, and that zone's offset from UTC in minutes.
  const parts = (ms, tz) => {
    const o = {};
    for (const p of new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(ms)) o[p.type] = p.value;
    return o;
  };
  const offsetMin = (ms, tz) => { const o = parts(ms, tz); return Math.round((Date.UTC(+o.year, +o.month - 1, +o.day, +o.hour % 24, +o.minute) - Math.floor(ms / 60000) * 60000) / 60000); };
  // The instant when a zone's clock shows the given local date and time. Around a daylight-saving
  // change the clock either shows a time twice (autumn: the first is used) or skips it (spring:
  // 2:30 does not exist, so the time an hour on, 3:30, is used, as calendars do). `skipped` says so.
  const instant = (dateStr, timeStr, tz) => {
    const [y, mo, d] = dateStr.split('-').map(Number); const [hh, mm] = timeStr.split(':').map(Number);
    const guess = Date.UTC(y, mo - 1, d, hh, mm);
    const shows = (t) => { const o = parts(t, tz); return +o.year === y && +o.month === mo && +o.day === d && +o.hour % 24 === hh && +o.minute === mm; };
    const cands = [...new Set([offsetMin(guess - 43200000, tz), offsetMin(guess + 43200000, tz)].map((o) => guess - o * 60000))];
    const real = cands.filter(shows);
    const t = real.length ? Math.min(...real) : Math.max(...cands);
    return Object.assign(new Number(t), { skipped: !real.length });
  };
  const fmt = (ms, tz, opts) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, ...opts }).format(ms);
  // The browser's short name (EST, GMT); where it only gives an offset (GMT+5:30) for a zone that
  // never changes its clocks, the name people use (IST, JST, SGT).
  const steady = {};
  for (const p of places) if (p.kind === 'abbr' && !steady[p.zone] && !/^(GMT|UTC)$/.test(p.name)) steady[p.zone] = p.name;
  const yearRound = (tz) => { const y = new Date().getUTCFullYear(); return offsetMin(Date.UTC(y, 0, 15), tz) === offsetMin(Date.UTC(y, 6, 15), tz); };
  const shortName = (ms, tz) => {
    const n = fmt(ms, tz, { timeZoneName: 'short' }).split(' ').pop();
    return /^GMT[+\-−]/.test(n) && steady[tz] && yearRound(tz) ? steady[tz] : n;
  };

  // ---------- A place picker: type, then choose from the list ----------
  // A text box with its own list (the browser's datalist filters by what is already in the box,
  // so a filled box showed one choice). It opens on focus, filters as you type, and shows each
  // place's time. Arrow keys move, Enter chooses, Escape puts back what was there.
  let pickerId = 0;
  const picker = ({ aria, placeholder, chosen, onPick, keepEmpty }) => {
    const id = `tzp${++pickerId}`;
    const input = h('input', { type: 'text', id, role: 'combobox', 'aria-label': aria, 'aria-expanded': 'false', 'aria-controls': `${id}-list`, 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false', placeholder });
    const list = h('ul', { class: 'tzlist', id: `${id}-list`, role: 'listbox', 'aria-label': aria, hidden: true });
    const box = h('div', { class: 'tzpick' }, input, list);
    let current = chosen, hits = [], sel = -1;
    const shown = () => (current ? label(current) : '');
    input.value = shown();
    const at = () => currentInstant();
    const option = (p, i) => {
      const t = at();
      return h('li', { id: `${id}-o${i}`, role: 'option', 'aria-selected': String(i === sel), class: i === sel ? 'on' : '', onmousedown: (e) => { e.preventDefault(); pick(p); } },
        h('span', { class: 'tzname' }, h('b', {}, p.name), h('span', {}, p.sub)),
        h('span', { class: 'tztime' }, fmt(t, p.zone, { hour: 'numeric', minute: '2-digit' }), h('span', {}, `${api.offset_label(offsetMin(t, p.zone))} · ${shortName(t, p.zone)}`)));
    };
    const draw = () => {
      list.replaceChildren(...(hits.length ? hits.map(option) : [h('li', { class: 'tznone' }, input.value.trim() ? 'No place by that name. Try its country or the nearest large city.' : 'Type a city, country, state or abbreviation such as EST or IST.')]));
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      if (sel >= 0) { input.setAttribute('aria-activedescendant', `${id}-o${sel}`); list.children[sel]?.scrollIntoView({ block: 'nearest' }); } else input.removeAttribute('aria-activedescendant');
    };
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const pick = (p) => {
      close();
      if (keepEmpty) { input.value = ''; onPick(p); return; }
      current = p; input.value = shown(); onPick(p);
    };
    input.addEventListener('focus', () => { input.select(); hits = search(input.value === shown() ? '' : input.value, at()); sel = -1; draw(); });
    input.addEventListener('input', () => { hits = search(input.value, at()); sel = hits.length ? 0 : -1; draw(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) { hits = search(input.value === shown() ? '' : input.value, at()); draw(); }
        if (!hits.length) return;
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
        draw();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (hits[sel]) pick(hits[sel]);
        else if (input.value.trim() && input.value !== shown()) status.replaceChildren(msg('bad', `No place called “${input.value.trim()}”. Try its country, the nearest large city, or an abbreviation such as EST.`));
      } else if (e.key === 'Escape') {
        if (!list.hidden) { e.preventDefault(); close(); input.value = shown(); }
      }
    });
    input.addEventListener('blur', () => { close(); input.value = shown(); });
    return { box, input, set: (p) => { current = p; input.value = shown(); } };
  };

  // ---------- The page ----------
  const now = Date.now();
  const nowParts = parts(now, here);
  const date = h('input', { type: 'date', id: 'date', value: `${nowParts.year}-${nowParts.month}-${nowParts.day}`, 'aria-label': 'Date' });
  const time = h('input', { type: 'time', id: 'time', value: `${nowParts.hour}:${pad(Math.floor(+nowParts.minute / 15) * 15)}`, step: '900', 'aria-label': 'Time' });
  let srcPlace = placeFor(here);
  const currentInstant = () => (date.value && time.value ? +instant(date.value, time.value, srcPlace.zone) : Date.now());
  const status = h('div');
  const src = picker({ aria: 'Time zone of the time above', placeholder: 'City, country or zone', chosen: srcPlace, onPick: (p) => { srcPlace = p; run(); } });
  let shownPlaces = (P.zones || ['America/Toronto', 'Europe/London', 'Asia/Kolkata']).filter(valid).map(placeFor);
  const hereShown = () => shownPlaces.some((p) => p.zone === here);
  if (!hereShown()) shownPlaces.unshift(placeFor(here));
  const adder = picker({ aria: 'Add a city or time zone', placeholder: 'City, country or zone', keepEmpty: true, onPick: (p) => {
    if (!shownPlaces.some((x) => x.name === p.name && x.zone === p.zone)) shownPlaces.push(p);
    addTile.close();
    run();
  } });
  // Adding a place: a + card after the others, which turns into the search box when pressed and
  // back into the + when you leave it empty or choose a place.
  const addBtn = h('button', { type: 'button', class: 'tzaddbtn', 'aria-label': 'Add a city or country' }, h('span', { 'aria-hidden': 'true' }, '+'), 'Add city or country');
  const addTile = h('div', { class: 'tzcard tzadd' }, addBtn);
  addTile.close = () => { if (addTile.contains(adder.box)) addTile.replaceChildren(addBtn); };
  addBtn.addEventListener('click', () => {
    addTile.replaceChildren(adder.box);
    // The list is wider than the card: open it towards the side with room.
    const r = addTile.getBoundingClientRect();
    adder.box.classList.toggle('toleft', r.left + 340 > document.documentElement.clientWidth);
    adder.input.focus();
  });
  adder.input.addEventListener('blur', () => setTimeout(() => {
    if (document.activeElement !== adder.input && !adder.input.value) { addTile.close(); }
  }, 0));
  adder.input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !adder.input.value) { addTile.close(); addBtn.focus(); }
  });
  const cards = h('div', { class: 'tzcards' });
  const planner = h('div', { class: 'scroll' });
  const caption = h('p', { class: 'sample' });

  const run = () => {
    const tz = srcPlace.zone;
    if (!date.value || !time.value) { status.replaceChildren(msg('bad', 'Choose a date and a time.')); return; }
    const at = instant(date.value, time.value, tz);
    const t = +at;
    const base = new Date(t);
    const dayOf = (z) => fmt(t, z, { year: 'numeric', month: '2-digit', day: '2-digit' });
    cards.replaceChildren(...shownPlaces.map((p, i) => {
      const z = p.zone;
      const mine = z === here && i === shownPlaces.findIndex((x) => x.zone === here);
      return h('div', { class: 'tzcard' + (z === tz ? ' src' : '') },
        h('div', { class: 'sample' }, title(p) + (mine ? ' · your time zone' : '')),
        h('b', {}, fmt(base, z, { hour: 'numeric', minute: '2-digit' })),
        h('div', { class: 'sample' }, fmt(base, z, { weekday: 'short', month: 'short', day: 'numeric' }) + (dayOf(z) === dayOf(tz) ? '' : ' (different day)')),
        h('div', { class: 'sample mono' }, api.offset_label(offsetMin(t, z)) + ' · ' + shortName(base, z)),
        mine ? null : h('button', { type: 'button', class: 'tzx', title: 'Remove', 'aria-label': `Remove ${title(p)}`, onclick: () => { shownPlaces = shownPlaces.filter((x) => x !== p); run(); } }, '×'));
    }), addTile);
    // Meeting planner: 24 hours starting at midnight in the source zone.
    const start = +instant(date.value, '00:00', tz);
    const hours = Array.from({ length: 24 }, (_, i) => start + i * 3600000);
    const sel = Math.max(0, Math.min(23, Math.round((t - start) / 3600000)));
    planner.replaceChildren(h('table', { class: 'tzplan' },
      h('tbody', {}, shownPlaces.map((p) => h('tr', {}, h('th', {}, title(p)), hours.map((ms, i) => {
        const hr = +parts(ms, p.zone).hour;
        const kind = hr >= 9 && hr < 17 ? 'work' : hr >= 7 && hr < 22 ? 'awake' : 'night';
        return h('td', { class: `${kind}${i === sel ? ' now' : ''}`, title: fmt(ms, p.zone, { weekday: 'short', hour: 'numeric', minute: '2-digit' }), onclick: () => { time.value = fmt(ms, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }); run(); } }, String(hr));
      }))))));
    caption.textContent = `Each column is one hour of ${fmt(base, tz, { weekday: 'long', month: 'long', day: 'numeric' })} in ${title(srcPlace)}, with the local hour in each place. Dark green: 9 to 5. Light green: 7 am to 10 pm. Click an hour to pick it.`;
    const all = hours.filter((ms) => shownPlaces.every((p) => { const hr = +parts(ms, p.zone).hour; return hr >= 9 && hr < 17; }));
    status.replaceChildren(msg('ok', `Times shown for ${shownPlaces.length} places. ${all.length ? `Working hours (9 to 5) overlap everywhere at ${all.map((ms) => fmt(ms, tz, { hour: 'numeric' })).join(', ')} ${title(srcPlace)} time.` : 'There is no hour when it is 9 to 5 everywhere; pick the light-green hours, when everyone is awake.'}`), at.skipped ? msg('note', `${time.value} does not exist on that day in ${title(srcPlace)}: the clocks spring forward an hour, so ${fmt(t, tz, { hour: 'numeric', minute: '2-digit' })} is shown.`) : null);
  };
  [date, time].forEach((el) => el.addEventListener('input', run));
  const nowBtn = h('button', { type: 'button', onclick: () => { const p = parts(Date.now(), srcPlace.zone); date.value = `${p.year}-${p.month}-${p.day}`; time.value = `${p.hour}:${p.minute}`; run(); } }, 'Now');
  app.replaceChildren(
    h('div', { class: 'bar' }, date, time, h('span', {}, 'in'), src.box, nowBtn),
    status, cards,
    h('h2', { class: 'calch' }, 'Meeting planner'),
    caption,
    planner);
  run();
});
