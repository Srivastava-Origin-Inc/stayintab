// Longer help sections for each tool page, rendered after "How to use it".
// Our own writing. Statements about tool behaviour match the engine's tests.

export interface Section {
  h: string;
  p: string[];
  list?: string[];
}

export const help: Record<string, Section[]> = {
  'json-formatter': [
    {
      h: 'What strict JSON allows',
      p: [
        'JSON looks like JavaScript, but it is stricter, and most "invalid JSON" errors come from writing it the JavaScript way. A JSON text is one value: an object, array, string, number, true, false or null. Objects and arrays may nest to any depth.',
      ],
      list: [
        'Strings and object keys use double quotes. Single quotes are not allowed.',
        'No comma after the last item in an object or array.',
        'No comments, neither // nor /* */.',
        'Numbers have no leading zeros (007), no leading plus sign, and no NaN or Infinity.',
        'Tabs and newlines inside a string must be escaped as \\t and \\n.',
      ],
    },
    {
      h: 'Format, minify or validate',
      p: [
        'Format adds line breaks and indentation so a person can read the structure. Use it on API responses, log lines and config files. Minify does the opposite and removes every space that is not inside a string, which is what you want before pasting JSON into an environment variable, a query string or a test fixture. Both validate the input first, so a broken document never produces output that looks fine.',
        'When the input is invalid, the message names the first problem with its line and column. JSON errors often show up a little after the real mistake: a missing closing quote, for example, is reported where the parser finally gives up. Go to error selects the reported spot so you can look just before it.',
      ],
    },
    {
      h: 'What formatting can change',
      p: [
        'Only the whitespace between values. Every key, value and escape is copied exactly as written, in the same order, so the output means the same to any program and differs from the input only in line breaks and indentation. That matters before you paste it back into a system that compares text byte by byte.',
      ],
      list: [
        'Numbers stay as typed: 125.50 stays 125.50, 1e3 stays 1e3, and a 30-digit ID keeps every digit. Numbers too large for most programs, such as 1e400, are valid JSON and are kept too.',
        'Escapes in strings stay as typed: \\u00e9 is not turned into é, and \\/ stays \\/.',
        'If an object repeats a key, both copies are kept and a warning names the key and its line. Most programs read only the last one, so a repeated key usually loses data and is worth fixing at the source.',
        'A byte order mark at the start of a file is dropped; it is not part of the JSON.',
      ],
    },
    {
      h: 'Why format JSON locally',
      p: [
        'The JSON people need to read is often the JSON they should not share: API responses with access tokens, webhook bodies with customer names, exported records with account numbers. Many online formatters send the text to a server, and some keep it. This tool runs as WebAssembly inside a frame that the browser forbids from making network requests, so the data never leaves your machine. The About page explains how to check that yourself.',
      ],
    },
  ],

  'xml-formatter': [
    {
      h: 'Well-formed versus valid',
      p: [
        'XML has two levels of correctness. A document is well formed when it follows the basic syntax rules, which every XML parser requires. It is valid when it also matches a schema (an XSD or DTD) that says which elements may appear and in what order. This tool checks the first level. If a system rejects your XML with a schema error, the document is already well formed and the problem is in the content.',
      ],
    },
    {
      h: 'The rules that catch people out',
      p: ['Most well-formedness errors come from a short list of rules.'],
      list: [
        'Exactly one root element contains everything else.',
        'Every start tag has a matching end tag, closed in reverse order: <a><b></b></a>, never <a><b></a></b>. An empty element can be written <c/>.',
        'Names are case-sensitive: <Amount> and </amount> do not match.',
        'Attribute values are quoted, with single or double quotes.',
        'A bare & or < in text must be written &amp; or &lt;.',
        'The <?xml ... ?> declaration, if present, comes first with nothing before it.',
      ],
    },
    {
      h: 'What formatting changes',
      p: [
        'Format puts each element on its own line with the indent you choose. Minify removes the whitespace between tags. In both modes, spaces at the start and end of text inside an element are trimmed, which suits data formats where layout carries no meaning. If whitespace inside elements matters to you, for example text marked xml:space="preserve", keep the original.',
        'Comments, processing instructions, CDATA sections, namespace prefixes and attribute order are kept as written.',
      ],
    },
    {
      h: 'Safe with untrusted XML',
      p: [
        'XML parsers that resolve external entities can be tricked into reading local files or calling other servers (an XXE attack), and entity expansion can be used to exhaust memory. This tool never loads a DTD or expands an external entity; a DOCTYPE is kept as text. Together with the sandbox, which cannot make network requests, that makes it safe to inspect XML from an unknown source.',
      ],
    },
  ],

  'text-compare': [
    {
      h: 'Reading the result',
      p: [
        'Each row is one line. The two number columns give the line number in the original and in the changed text. Rows marked − exist only in the original, rows marked + only in the changed version, and unmarked rows are the same in both. When a line was edited rather than added or removed, it appears as a − row followed by a + row, and the words that differ are highlighted so you do not have to compare them by eye.',
        'With Fold unchanged lines on, long stretches with no changes collapse to a single row that says how many lines it hides, leaving three lines of context around each change.',
      ],
    },
    {
      h: 'Options',
      list: [
        'Ignore surrounding spaces treats lines as equal when they differ only in indentation or trailing spaces. Useful for code that was re-indented and for text copied out of PDFs.',
        'Ignore case treats upper and lower case as the same, which helps with SQL, headers and identifiers that changed case.',
        'Windows (CRLF) and Unix (LF) line endings are always treated the same.',
      ],
      p: ['With either option on, rows show the original text, and word highlighting is turned off because it would show differences the option is meant to ignore.'],
    },
    {
      h: 'Good uses',
      list: [
        'Configuration files before and after a deployment.',
        'Two versions of a contract clause, policy or release note.',
        'SQL or log output from two environments.',
        'API responses from two versions of a service; format them with the JSON formatter first so both have the same layout.',
      ],
      p: [],
    },
    {
      h: 'How the comparison works',
      p: [
        'The tool looks for the longest sequence of lines the two texts have in common and reports everything else as added or removed. This is the same family of algorithm used by git diff. A block that was moved shows as removed in one place and added in another, because the tool compares order as well as content. Within each pair of changed lines it runs the same comparison on words to find the highlights.',
        'Both texts stay in this tab. That matters when the documents are drafts, contracts or configs with credentials, which are exactly the files people most often need to compare.',
      ],
    },
  ],

  'hash-generator': [
    {
      h: 'Which algorithm to use',
      p: ['A hash turns any input into a short fixed-length fingerprint. The same input always gives the same hash, and a one-character change gives a completely different one.'],
      list: [
        'SHA-256: the default choice for checksums, signatures and content addressing.',
        'SHA-384 and SHA-512: longer outputs from the same family, common in certificates and some package managers.',
        'SHA-224: a shortened SHA-256, rarely needed.',
        'SHA3-256 and SHA3-512: a different design standardised in 2015; use them when a specification asks for SHA-3.',
        'SHA-1 and MD5: collisions can be manufactured, so never rely on them for security. They are here because older downloads and systems still publish them.',
      ],
    },
    {
      h: 'Checking a download',
      p: [
        'Many projects publish a checksum next to each download. Choose Hash a file, pick the file you downloaded, and paste the published checksum into Expected. If one row turns green, the file matches. If nothing matches, check that you are comparing against the right algorithm and the right file, then download again; a mismatch means the file is incomplete or not the one that was published.',
        'Files are read by your browser and hashed in WebAssembly in this tab. They are not uploaded, which makes the tool suitable for internal builds and private documents.',
      ],
    },
    {
      h: 'Why my hash differs from the command line',
      p: ['When text hashes differently in two tools, the input is almost always different, not the algorithm.'],
      list: [
        'A trailing newline. echo "hello world" | sha256sum hashes 12 bytes including a newline; this tool hashes exactly what is in the box. Use echo -n or printf to match.',
        'Line endings. Text copied on Windows may contain CRLF instead of LF.',
        'Encoding. This tool hashes text as UTF-8. Accented letters in another encoding give different bytes and a different hash.',
        'Leading or trailing spaces copied with the text.',
      ],
    },
    {
      h: 'Hashes are not password storage or signatures',
      p: [
        'A plain hash is fast, which is what you want for checksums and what you do not want for passwords: an attacker can try billions of guesses a second. Store passwords with a deliberately slow function such as Argon2, scrypt or bcrypt. To prove a message came from someone who holds a key, use an HMAC or a digital signature rather than a bare hash.',
      ],
    },
  ],

  'jwt-decoder': [
    {
      h: 'What is inside a JWT',
      p: [
        'A JSON Web Token is three pieces of Base64url text joined by dots: header.payload.signature. The header is a small JSON object naming the signing algorithm (alg) and often a key ID (kid). The payload is a JSON object of claims: statements such as who the user is and when the token expires. The signature is computed over the first two parts with a key held by the issuer. Because the first two parts are only encoded, not encrypted, anyone who has the token can read them, which is exactly what this tool does.',
      ],
    },
    {
      h: 'The registered claims',
      p: ['These claim names have agreed meanings. The tool shows the time-based ones as dates.'],
      list: [
        'iss (issuer): who created the token, often a URL.',
        'sub (subject): who the token is about, usually a user ID.',
        'aud (audience): which service the token is meant for. A service should reject tokens addressed to someone else.',
        'exp (expiration time): after this moment the token must not be accepted.',
        'nbf (not before): before this moment the token must not be accepted.',
        'iat (issued at): when the token was created.',
        'jti (JWT ID): a unique ID, useful for revoking a single token.',
      ],
    },
    {
      h: 'Decoding is not verifying',
      p: [
        'Reading a token tells you what it claims, not whether the claims are true. Anyone can write a token saying they are an administrator. What makes a token trustworthy is the signature: a server recomputes it with the right key and compares. For HS256, HS384 and HS512 the key is a shared secret, which you can enter here to check the signature locally. RS256, ES256 and similar algorithms use a public key; this tool does not check those yet and says so instead of guessing.',
        'Two mistakes cause many JWT security bugs. The first is accepting alg "none", which means the token has no signature at all; the tool warns when it sees it. The second is letting the token\'s own header choose the algorithm, so that a token signed with HMAC using a public key as the secret is accepted. Servers should decide which algorithm they expect, not take it from the token.',
      ],
    },
    {
      h: 'Reading the times',
      p: [
        'JWT times are whole seconds since 1 January 1970 UTC. The status line compares exp and nbf with your computer\'s clock. If a token you expect to work shows as expired, check the time on the machine that issued it as well as your own: servers usually allow a minute or two of clock skew. A value thirteen digits long is a sign the issuer wrote milliseconds by mistake, and the tool flags that too.',
      ],
    },
    {
      h: 'Why decode tokens locally',
      p: [
        'An unexpired access token is as good as a password until it expires. Pasting one into a website that sends it to a server hands that server your session. This decoder runs as WebAssembly in a sandboxed frame whose security policy blocks every network request, so the token and any secret you enter stay in this tab.',
      ],
    },
  ],

  'base64': [
    {
      h: 'How Base64 works',
      p: [
        'Base64 turns any bytes into text made of 64 safe characters: A–Z, a–z, 0–9, + and /. It takes the input three bytes (24 bits) at a time and writes them as four characters of six bits each. When the input does not divide evenly into threes, the output is padded with one or two = signs. The result is always about a third larger than the original, which is the price of surviving systems that only carry text.',
      ],
    },
    {
      h: 'Where you meet it',
      list: [
        'Email attachments, wrapped at 76 characters a line.',
        'data: URLs that embed images or fonts directly in HTML or CSS.',
        'HTTP Basic authentication, where “user:password” is Base64-encoded, not protected.',
        'JSON Web Tokens, which use the URL-safe variant without padding.',
        'Kubernetes secrets, certificates in PEM files, and binary fields in JSON APIs.',
      ],
      p: [],
    },
    {
      h: 'Standard or URL-safe',
      p: [
        'Standard Base64 uses + and /, which have special meanings in URLs and file paths. Base64url swaps them for - and _, and usually leaves out the = padding. The decoder detects which alphabet you pasted and accepts input with or without padding. If a string mixes both alphabets, it was probably damaged in copying, and the tool says so.',
      ],
    },
    {
      h: 'Text and character encodings',
      p: [
        'Base64 encodes bytes, not letters. When you encode text here it is first turned into UTF-8 bytes, which is what web APIs expect. Accented letters and emoji therefore take more than one byte each. When decoding, the tool shows the result as text if it is valid UTF-8 and as hexadecimal bytes otherwise, with a Save button so you can recover a file such as an image or PDF.',
      ],
    },
    {
      h: 'Common decoding errors',
      list: [
        'A character outside the alphabet, often a space replaced by + when Base64 passes through a URL, or a stray quote copied with the value. The error gives its position.',
        'Wrong length: a character was lost or added. Valid Base64 without padding never leaves a single character over.',
        'Padding in the middle: two encoded values were joined together.',
      ],
      p: ['Remember that Base64 is an encoding, not encryption. If a value matters, protect it some other way.'],
    },
  ],

  'uuid-generator': [
    {
      h: 'Reading a UUID',
      p: [
        'A UUID is 128 bits written as 32 hexadecimal digits in groups of 8-4-4-4-12, for example 550e8400-e29b-41d4-a716-446655440000. The first digit of the third group is the version: 4 in that example. The first digit of the fourth group holds the variant; for standard UUIDs it is 8, 9, a or b. The inspector reads both, and for time-based versions it pulls out the moment the ID was made.',
      ],
    },
    {
      h: 'The versions you will meet',
      list: [
        'Version 1: a timestamp plus a node ID that is often the machine\'s network address, which leaks when and where it was created.',
        'Version 3 and 5: derived from a name with MD5 or SHA-1, so the same name always gives the same UUID.',
        'Version 4: 122 random bits. The most common kind.',
        'Version 6: version 1 rearranged so the IDs sort by time.',
        'Version 7: a 48-bit Unix time in milliseconds followed by random bits. Sorts by creation time.',
        'Version 8: a layout chosen by the application.',
      ],
      p: [],
    },
    {
      h: 'ULIDs',
      p: [
        'A ULID is also 128 bits: 48 bits of Unix milliseconds and 80 random bits, written as 26 characters of Crockford Base32. That alphabet leaves out I, L, O and U so IDs are easy to read aloud and hard to mistype. ULIDs sort by time as text, like UUID v7. Because both are 128 bits, the inspector shows each UUID as a ULID and each ULID as a UUID, which helps when two systems store the same ID differently.',
      ],
    },
    {
      h: 'Choosing for a database key',
      p: [
        'Random v4 keys scatter new rows across a B-tree index, which slows inserts and wastes cache as tables grow. UUID v7 and ULID start with the time, so new rows land near each other at the end of the index. Store them in a native 16-byte UUID or binary column rather than as 36-character text; it halves the space and speeds up comparisons. IDs generated here in one batch share a millisecond and are listed in sort order.',
      ],
    },
    {
      h: 'Randomness',
      p: [
        'The random bits come from your browser\'s cryptographic generator (crypto.getRandomValues), the same source used for keys, so the IDs are unpredictable. Nothing is generated on a server and nothing is logged.',
      ],
    },
  ],

  'unix-timestamp': [
    {
      h: 'What a Unix timestamp is',
      p: [
        'A Unix timestamp counts seconds since 00:00:00 UTC on 1 January 1970, called the Unix epoch. It is the same number everywhere in the world at the same instant, which is why systems store time this way and convert to local time only for display. Negative numbers are moments before 1970.',
      ],
    },
    {
      h: 'Seconds, milliseconds or more',
      p: ['Different languages count in different units, which is the most common source of confusion:'],
      list: [
        'Seconds: Unix shells (date +%s), PHP time(), Python time.time() (with a fraction), JWT claims, most databases.',
        'Milliseconds: JavaScript Date.now(), Java System.currentTimeMillis(), many JSON APIs.',
        'Microseconds: PostgreSQL internals, some logging systems.',
        'Nanoseconds: Go time.UnixNano(), InfluxDB, some tracing tools.',
      ],
    },
    {
      h: 'Common mistakes',
      list: [
        'Reading milliseconds as seconds gives a date tens of thousands of years in the future; reading seconds as milliseconds gives a date in January 1970. This tool detects the unit from the length to avoid both.',
        'Treating a date-time without a zone as local time on one machine and UTC on another. ISO 8601 times should carry Z or an offset such as -05:00.',
        'Adding 24 hours to cross a day in local time. On daylight-saving changeover days a local day is 23 or 25 hours long.',
      ],
      p: [],
    },
    {
      h: 'Formats it shows',
      list: [
        'ISO 8601 / RFC 3339, such as 2026-12-17T15:00:00Z: the safest text form for APIs and logs.',
        'HTTP date, such as Thu, 17 Dec 2026 15:00:00 GMT: used in Date, Expires and Last-Modified headers.',
        'RFC 2822: the date format of email headers.',
        'ISO week, such as 2026-W51: weeks start on Monday, and week 1 contains the year\'s first Thursday.',
      ],
      p: [],
    },
    {
      h: 'The year 2038 problem',
      p: [
        'Systems that store Unix time as a signed 32-bit number run out at 2147483647, which is 03:14:07 UTC on 19 January 2038; one second later the value wraps to a date in 1901. Most modern systems use 64 bits, but embedded devices, old file formats and some database columns still do not. The tool notes when a time is past that limit so you can check how it will be stored.',
      ],
    },
  ],

  'json-compare': [
    {
      h: 'What counts as a difference',
      p: ['The compare reads both documents as data, so it reports changes in meaning and ignores changes in layout.'],
      list: [
        'Changed: the same path holds a different value of the same type, such as "status": "open" becoming "closed".',
        'Added and removed: a key or array element exists on only one side.',
        'Type changed: the same path holds a different kind of value, such as 42 becoming "42", or an object becoming null. These are a common cause of API bugs and are listed separately.',
        'Ignored: key order, whitespace, indentation, and number spelling such as 1, 1.0 and 1e0.',
      ],
    },
    {
      h: 'Reading the paths',
      p: [
        'Each difference has a path in JSONPath style. $ is the whole document, .name steps into a key, and [2] picks the third element of an array (counting starts at zero). Keys with spaces or symbols are written in brackets, such as $["order id"]. When arrays are matched by a key, the path names the element by its key value instead of its position, for example $.items[?(@.id==7)].qty, which stays meaningful even if items were reordered.',
      ],
    },
    {
      h: 'Choosing how arrays are compared',
      list: [
        'By position (default): element 0 with element 0, and so on. Right for ordered data such as steps, coordinates or a sorted list. One insertion near the start shifts everything after it, so many differences appear.',
        'Ignore order: elements are matched by content wherever they are. Right for sets such as tags or permissions. Duplicates are counted, so [1, 1] differs from [1].',
        'Match by key: objects in arrays are paired by a field such as id, sku or accountId, then compared field by field. Right for lists of records, such as API results, where order is not guaranteed.',
      ],
      p: [],
    },
    {
      h: 'Good uses',
      list: [
        'An API response before and after a deployment, to catch fields that changed type or disappeared.',
        'Configuration exported from two environments.',
        'A test fixture against the actual output of a failing test.',
        'Two versions of an OpenAPI or JSON Schema document.',
      ],
      p: ['If either side is not valid JSON, the error names the side, line and column. The JSON formatter is the quickest way to fix it.'],
    },
  ],

  'yaml-json': [
    {
      h: 'YAML 1.2 and the surprises of older YAML',
      p: [
        'This converter follows YAML 1.2, the current version. Many older tools follow YAML 1.1, where unquoted yes, no, on, off, y and n are booleans. That is behind the well-known “Norway problem”: the country code NO turning into false. Under YAML 1.2 these are ordinary strings, and the converter keeps them as strings.',
        'Some YAML 1.2 rules still catch people out. An unquoted 01234 is the number 1234, so ZIP codes and IDs lose their leading zero; 1.10 is the number 1.1, so version strings change. Put such values in quotes in the YAML to keep them as text.',
      ],
    },
    {
      h: 'YAML to JSON',
      list: [
        'Anchors (&name) and aliases (*name) are expanded, so the JSON contains the repeated values in full.',
        'Merge keys (<<: *defaults), used in docker-compose and CI files, are applied: the mapping gets the anchored keys it does not set itself.',
        'A file with several documents separated by --- becomes a JSON array, one item per document, as in a Kubernetes manifest that holds many resources.',
        'Keys keep their order.',
        'JSON keys must be strings, so keys such as 1 or true are turned into the strings "1" and "true", with a warning.',
        'Values JSON cannot hold, such as .inf and .nan, become strings, with a warning.',
        'Comments are dropped, because JSON has no comments.',
      ],
      p: [],
    },
    {
      h: 'JSON to YAML',
      p: [
        'Every JSON document is valid YAML 1.2, but the result is hard to read. The converter writes block-style YAML with one key per line. Strings that YAML would otherwise read as another type, such as "true", "123" or "null", are quoted so that converting back gives exactly the same JSON. Strings with line breaks are written as YAML block text where possible.',
      ],
    },
    {
      h: 'Reading errors',
      p: [
        'YAML is sensitive to indentation. Most errors come from a tab used for indentation (YAML allows only spaces), a list item indented differently from its siblings, or a colon inside an unquoted value. The error message gives the line and column where the parser stopped; the mistake is usually on that line or the one above.',
        'Config files often contain database passwords, API tokens and internal hostnames. This converter runs in a sandbox that cannot make network requests, so they stay on your machine.',
      ],
    },
  ],

  'csv-json': [
    {
      h: 'How the file is read',
      p: [
        'CSV has no single standard, so the viewer looks at the first lines and picks the delimiter that splits every line into the same number of fields: comma, semicolon (common in Europe, where the comma is the decimal mark), tab or pipe. You can override it. Fields in double quotes may contain the delimiter, line breaks and doubled quotes (""), following RFC 4180. A byte-order mark at the start, which Excel adds to UTF-8 files, is removed.',
        'The first row is used as the header. Empty header cells are named column1, column2 and so on, and repeated names get a suffix such as amount_2 so that every JSON key is unique.',
      ],
    },
    {
      h: 'The column summary',
      p: [
        'For each column the viewer shows its type (number, boolean, text or empty), how many cells are filled and how many distinct values it holds. That is often enough to spot a problem before importing: a numeric column that reads as text because of one stray value, an ID column with duplicates, or a column that is mostly empty. Rows with more or fewer fields than the header are listed by line number.',
      ],
    },
    {
      h: 'CSV to JSON',
      list: [
        'Array of objects: one object per row, keyed by the header. The usual choice for APIs and JavaScript.',
        'Array of arrays: the header row first, then each row as a list. Smaller, and keeps duplicate column names.',
        'Detect numbers and true/false: turns 12.50 into 12.5, true into true and empty cells into null. Values with leading zeros, such as 00123 or 0412 555 0101, stay as text, because they are usually IDs and phone numbers.',
      ],
      p: [],
    },
    {
      h: 'JSON to CSV',
      p: [
        'Paste an array of objects to get CSV. Columns are the union of all keys, in the order they first appear, so objects with missing fields leave empty cells. Nested objects become dotted columns such as address.city. Arrays inside an object are written as JSON text in one cell. Values containing the delimiter, quotes or line breaks are quoted correctly.',
      ],
    },
    {
      h: 'Opening the result in Excel',
      p: [
        'Excel guesses types as it opens a CSV, which can turn IDs into numbers and lose leading zeros, or turn codes like 1-2 into dates. To keep values as typed, use Data > From Text/CSV and set those columns to Text. Choose the semicolon delimiter if your Excel uses a comma as the decimal mark.',
      ],
    },
  ],

  'bic-validator': [
    {
      h: 'How a BIC is built',
      p: ['A Business Identifier Code (ISO 9362) has 8 or 11 characters in four parts:'],
      list: [
        'Party prefix (4 characters): identifies the institution. Older codes use letters only; since 2014 digits are allowed.',
        'Country code (2 letters): the ISO 3166 code of the country where the institution is, such as CA, GB or DE.',
        'Location code (2 letters or digits): distinguishes institutions or offices in a country.',
        'Branch code (3 letters or digits, optional): a particular branch. XXX, or no branch at all, means the primary office.',
      ],
    },
    {
      h: 'What the checks catch',
      list: [
        'Wrong length: a BIC is 8 or 11 characters. 9 or 10 usually means a character was lost or doubled.',
        'A country code that is not an ISO 3166 code, often from transposed letters.',
        'A branch code starting with X other than XXX; those are reserved.',
        'A location code ending in 0, which marks a test and training BIC that live payments should not use.',
        'A location code ending in 1 (passive participant, not directly connected) or 2 (the receiver pays for incoming messages).',
      ],
      p: [],
    },
    {
      h: 'What it cannot check',
      p: [
        'A BIC has no check digit, unlike an IBAN, so a typo that keeps the format valid cannot be detected from the code alone. Whether a code is assigned, and to which institution, is recorded in the official BIC directory, which this tool deliberately does not include. Confirm a beneficiary bank\'s BIC with the bank or your payment provider before sending money.',
      ],
    },
    {
      h: 'BICs and Canadian payments',
      p: [
        'Canadian banks have BICs for international payments. Domestic Canadian payments are routed by the three-digit institution number and five-digit branch transit number instead. When receiving a wire from abroad, you typically give the sender your bank\'s BIC, your account number, and often the institution and transit numbers too.',
      ],
    },
  ],

  'qr-code-generator': [
    {
      h: 'What each type of code does',
      p: ['A QR code is only text. What a phone does with it depends on how that text starts, so each type here writes the format phone cameras recognise:'],
      list: [
        'Link: the address itself. Phones offer to open it in the browser. Include https:// so it is recognised as a link everywhere.',
        'Wi-Fi: WIFI:T:WPA;S:name;P:password;; Phones offer to join the network without typing the password. Special characters in the name or password are escaped for you.',
        'Contact: a vCard 3.0 card with name, company, title, phone, email and website. Phones offer to save it to contacts.',
        'Email: a mailto: link with the subject and message filled in. The phone opens a draft; nothing is sent until the person taps send.',
        'Phone: a tel: link that offers to call the number. Use the international format, such as +1 555 0100, for codes seen abroad.',
        'SMS: SMSTO:number:message, which opens a text message ready to send.',
        'Text: anything else, shown as plain text. Useful for table numbers, serial numbers or a short note.',
      ],
    },
    {
      h: 'Making a code that scans first time',
      p: [
        'Scanners need contrast and a quiet margin. Keep the code dark on a light background: many phone cameras and older scanners cannot read light-on-dark codes, so the tool warns you if you invert the colours. Keep the margin at 4 modules (the default) when the code is printed on a busy background, and do not crop it in a design tool.',
        'Shorter content makes a smaller, simpler code that scans from further away. A link such as https://example.com/menu is far easier to scan than one with long tracking parameters. The line under the preview shows the version (1 is the smallest, 40 the largest) and the number of modules across; when that number climbs above 50 or so, print the code larger.',
        'Error correction adds redundant data so a code still scans when part of it is dirty, torn or covered. Higher levels make the code denser. Medium suits most uses; choose High if you plan to put a small logo in the middle, and test the result.',
      ],
    },
    {
      h: 'PNG or SVG',
      p: [
        'PNG is a picture made of pixels. It works everywhere: Word, Google Docs, email, slides, label printers. Choose 1024 or 2048 pixels for print so edges stay sharp. SVG is a vector drawing that stays crisp at any size, which designers and sign makers prefer, and it is a very small file. Both are drawn with square modules and exact edges, with no blur.',
      ],
    },
    {
      h: 'Static codes and privacy',
      p: [
        'Many QR sites make “dynamic” codes: the code holds their short link, which forwards to yours. That lets them count scans, but the code stops working if the service shuts down or your plan ends, and every scan passes through their server. The codes made here are static: the link or text is inside the code. Nothing is counted, nothing expires, and your Wi-Fi password or contact details are never sent anywhere. The code is made by WebAssembly in a sandbox with no network access.',
        'If you need scan counts, put a link you control in the code, for example one with UTM parameters that your own analytics already reads.',
      ],
    },
  ],
  'merge-pdf': [
    {
      h: 'How merging works here',
      p: [
        'Each PDF is read inside the page, the pages you chose are copied in order into a new document, and the result is saved to your device. Pages are copied, not printed again, so text stays selectable and searchable, images keep their resolution, and the file size is close to the sum of the parts. Fonts and images shared between pages are carried along, and unused objects are dropped, so the merged file is often slightly smaller than the inputs together.',
        'Page sizes are kept as they were. Merging an A4 document with a US Letter one gives a PDF with both sizes, which every PDF reader handles. Page rotation set in the original is kept too.',
      ],
    },
    {
      h: 'Choosing pages from each file',
      p: ['Leave the box empty to take every page. Otherwise type pages and ranges separated by commas:'],
      list: [
        '1-3, 5 takes pages 1, 2, 3 and 5.',
        '2-last or 2- takes page 2 to the end, which drops a cover page.',
        'last takes only the final page, such as a signature page.',
        '3-1 takes pages in reverse order.',
      ],
    },
    {
      h: 'Files that cannot be merged',
      p: [
        'Password-protected PDFs are refused, because their contents are encrypted. Open the file with its password in your PDF reader, then save or print a copy without protection, and add that copy. PDFs that only have permission restrictions (no password to open) are usually fine.',
        'A damaged or incomplete download may not open; the tool names the file it could not read. Try downloading it again. Files that are not PDFs, such as Word documents, need saving as PDF first.',
      ],
    },
    {
      h: 'Privacy',
      p: [
        'Most online PDF tools upload your files to their servers, keep them for a while and delete them later, by their own account. Here the merge happens in this browser tab: the engine is WebAssembly running in a sandboxed frame that is blocked from making any network request. Open your browser’s developer tools, watch the Network tab while you merge, and you will see no upload. That makes it suitable for tax slips, payslips, bank statements, signed contracts and medical forms.',
      ],
    },
  ],
  'split-pdf': [
    {
      h: 'Extract or split',
      p: [
        'Extract makes one new PDF from the pages you list, in the order you list them. Use it to pull a single page out of a long statement, to drop pages you do not need, or to reorder pages: 3, 1, 2 puts page 3 first. Pages can be repeated, too.',
        'Split makes several PDFs. Each comma-separated part becomes its own file, so 1-2, 3-5, 6- gives three files. To cut a long scan into equal pieces, tick Split every and choose the number of pages per file; every 1 gives one file per page. The files are named after the source and their pages, such as scan-p3-5.pdf, and arrive together in one ZIP.',
      ],
    },
    {
      h: 'Writing page ranges',
      p: ['Pages are numbered from 1 as your PDF reader shows them, not by any printed page numbers. Spaces are ignored.'],
      list: [
        'A single page: 4',
        'A range: 2-6',
        'From a page to the end: 8- or 8-last or 8-end',
        'From the start to a page: -3',
        'The final page: last',
        'Reversed: 6-2',
      ],
    },
    {
      h: 'What is kept',
      p: [
        'Pages are copied, not re-rendered: text stays selectable and searchable, scanned images keep their resolution, and page size and rotation are preserved. Resources the chosen pages do not use are left out, so a short extract from a large file comes out small. Document-wide items such as the bookmark outline are not carried into the new files.',
        'Password-protected PDFs cannot be split until a copy without the password is saved from a PDF reader.',
      ],
    },
    {
      h: 'Privacy',
      p: [
        'Splitting usually means a sensitive document: one page of a lease for a landlord, one statement month for an application, one form out of an onboarding pack. The file is read and cut by WebAssembly in this tab, in a sandbox that cannot make network requests, so it never leaves your device.',
      ],
    },
  ],
  'images-to-pdf': [
    {
      h: 'Page size options',
      list: [
        'A4 or US Letter: each image is scaled to fit inside the page margins and centred, never stretched or cropped. Use this for documents someone will print.',
        'Orientation “match each image” turns the page landscape for wide images and portrait for tall ones. Choose Portrait or Landscape to force every page the same way.',
        'Same as each image: every page is exactly the size of its image, with no margin, at 96 pixels per inch. Use this for photos or screenshots that will only be viewed on screen.',
      ],
      p: [],
    },
    {
      h: 'Image quality and file size',
      p: [
        'JPEG photos are placed in the PDF unchanged. Their compressed data is copied as it is, so there is no loss of quality and no waiting for re-compression. The PDF is therefore about as large as the photos together: twelve 3 MB phone photos make a PDF of about 36 MB. If a form only accepts small files, resize the photos first, or choose a smaller size when exporting from your phone.',
        'PNG images are kept lossless, including transparency. Other formats your browser can open, such as WebP, GIF, BMP and AVIF, are converted to PNG inside the tab first; an animated GIF contributes its first frame.',
      ],
    },
    {
      h: 'Upright photos',
      p: [
        'Phones often save photos sideways and store a note saying which way is up. Many converters ignore that note and produce sideways pages. This tool reads it and rotates or mirrors the image on the page, so pages look as they do in your gallery.',
      ],
    },
    {
      h: 'Privacy',
      p: [
        'Images turned into PDFs are often personal: a passport and driving licence for a rental application, receipts for an expense claim, signed pages photographed at home. They are combined by WebAssembly in this tab, which is blocked from making network requests, and the PDF is saved straight to your device. Nothing is uploaded or kept.',
      ],
    },
  ],
  'compress-image': [
    {
      h: 'How the compression works',
      p: [
        'Your browser opens the picture, including formats such as HEIC in Safari or AVIF, and turns it upright using the orientation stored by phones. The pixels are then written again in the format you chose. For JPEG this uses progressive encoding with optimised Huffman tables, which makes files a few percent smaller than a basic encoder at the same quality. Above quality 90, full colour detail is kept; below it, colour is stored at half resolution, as cameras do, which the eye does not notice in photos.',
        'For PNG there are two choices. Lossless keeps every pixel exactly and picks the smallest PNG type that can hold the picture, such as grayscale or no alpha channel. Reducing to 256, 128 or 64 colours builds a palette tuned to the picture with the NeuQuant method; for screenshots, logos and illustrations the result usually looks the same and is often 60 to 80 percent smaller. Transparency is kept.',
        'Lossy WebP is written by your browser’s own WebP encoder, still inside the tab. Where a browser has no WebP encoder, WebP output is lossless.',
      ],
    },
    {
      h: 'Choosing settings',
      list: [
        'Photos for email, chat or a form: JPEG, quality 70 to 80, max width 1920 px.',
        'Photos for a website: WebP at quality 75, max width matching the largest size the page shows, often 1280 or 1600 px.',
        'Screenshots: PNG with 256 colours. If gradients show bands, choose lossless.',
        'A form that rejects files over a limit, such as 200 KB: lower the max width first, then the quality.',
      ],
      p: [],
    },
    {
      h: 'Comparing with the original',
      p: [
        'The preview shows the compressed file exactly as it was saved. Press and hold “Hold to see original” to swap in the original; release to go back. Look at fine texture such as hair, grass and text edges, where compression shows first. If a file comes out no smaller, it was already compressed at a similar or lower quality; the original is the better copy to keep.',
      ],
    },
    {
      h: 'Privacy and metadata',
      p: [
        'Photos from phones usually carry the exact location where they were taken, the phone model and the date. Uploading them to a compression website hands all of that over, along with the picture. Here, the picture is processed by WebAssembly in a sandboxed frame that cannot make network requests, and the compressed copy is written from the pixels alone, so it contains none of that metadata. The tool tells you what the original carried.',
      ],
    },
  ],
  'resize-image': [
    {
      h: 'Cropping',
      p: [
        'The box shows what will be kept; the darker area is cut away. Drag inside the box to move it, drag a corner handle to resize it, or focus it and use the arrow keys to nudge it one pixel at a time (ten with Shift). Choosing a shape such as 1:1 or 16:9 sets the largest box of that shape, centred, and keeps that shape while you resize it. Free lets you draw any rectangle; Original keeps the picture’s own proportions.',
        'The presets under “Size for…” set both the crop shape and the final size in one step, using the sizes each platform recommends, so you only need to place the box.',
      ],
    },
    {
      h: 'Resizing',
      p: [
        'The size boxes set the final width and height in pixels. With “Keep shape” on, typing one fills in the other so the picture is not stretched; turn it off to set both freely. The percentage buttons scale the cropped area, so 50% of a 4000-pixel-wide photo gives 2000 pixels.',
        'Shrinking uses Lanczos resampling over several neighbouring pixels, the method used by photo editors, which keeps edges crisp without the jagged look of simple pixel skipping. Enlarging uses a cubic filter. A picture enlarged beyond its original size cannot gain detail and will look soft; the tool says when that happens.',
      ],
    },
    {
      h: 'Rotating and flipping',
      p: [
        'Phone photos are turned upright automatically using the orientation they carry. Use the rotate buttons for pictures that are still sideways, such as scans, and flip to undo the mirror effect of some front cameras. Rotating resets the crop box, because the picture’s shape changes.',
      ],
    },
    {
      h: 'Format, quality and privacy',
      p: [
        'The file is saved in the same format as the original unless you choose another. JPEG suits photos, PNG suits screenshots and anything with transparency, and WebP is smaller than both for websites. The size of the file is shown before you download it. The saved copy is written from the pixels, so location, camera and date information in the original are not included, and the picture never leaves your device.',
      ],
    },
  ],
  'convert-image': [
    {
      h: 'What it can open',
      p: [
        'The tool opens pictures with your browser’s own decoder, so it reads every format the browser can display: JPEG, PNG, WebP, GIF, BMP, ICO, SVG and AVIF in current Chrome, Edge, Firefox and Safari, and HEIC and HEIF in Safari. An animated GIF or WebP gives its first frame. Phone photos are turned upright using their orientation tag before converting.',
      ],
    },
    {
      h: 'What each output gives you',
      list: [
        'JPG: photos at the quality you set. JPG has no transparency, so transparent areas are filled with the background colour you pick, white by default.',
        'PNG: an exact, lossless copy in the smallest PNG colour type that holds it. Transparency is kept.',
        'WebP: lossy at the quality you set, using your browser’s WebP encoder, or lossless when ticked. Transparency is kept either way.',
        'ICO: a favicon or Windows icon containing a PNG at each size you tick. Pictures that are not square are centred on a transparent square first, so nothing is stretched.',
      ],
      p: [],
    },
    {
      h: 'Converting many files',
      p: [
        'Add as many pictures as you like; each is converted in turn and gets its own Download button. With two or more, “Download all as ZIP” saves them in one file. Names keep the original name with the new extension, and duplicates get a number added. Changing the format or quality converts them all again.',
      ],
    },
    {
      h: 'Privacy',
      p: [
        'Online converters upload your pictures to their servers. This one does the work in a sandboxed frame in your tab that is blocked from the network. The converted files are written from the pixels, so they do not carry the original’s location, camera or date details.',
      ],
    },
  ],
  'word-counter': [
    {
      h: 'What is counted',
      list: [
        'Words: runs of letters or digits found with the Unicode word-boundary rules. Contractions and decimal numbers count once; each Chinese, Japanese or Korean character counts as a word.',
        'Characters: what you see as one character, so an emoji with a skin tone or a letter with an accent counts as one, even when it is stored as several code points.',
        'Sentences: text ending in a full stop, question mark or exclamation mark, or a paragraph break. Abbreviations such as “e.g.” can split a sentence early, as in most counters.',
        'Paragraphs: blocks of text separated by a blank line. Lines counts every line break.',
        'Size in UTF-8: how many bytes the text takes when saved, which matters for databases and some form fields.',
      ],
      p: [],
    },
    {
      h: 'Reading time, speaking time and readability',
      p: [
        'Reading time divides the word count by 238 words a minute, the average silent reading rate for adults reading non-fiction in English, from a 2019 review of 190 studies by Marc Brysbaert. Speaking time uses 140 words a minute, a comfortable pace for a talk or a video script.',
        'For English text of 30 words or more, the Flesch reading ease score rates how easy the text is, from 0 (very hard) to 100 (very easy), using sentence length and syllables per word. Plain English is 60 to 70. The US grade level estimates the school year that can read it comfortably. Syllables are estimated by rule, so treat both as a guide.',
      ],
    },
    {
      h: 'Keyword density',
      p: [
        'The keyword table lists the words you use most, leaving out common words such as “the” and “and”, with how often each appears and its share of all words. The phrase table shows two-word phrases used at least twice. Use them to catch a word you repeat too often, or to check that a page mentions its main topic. There is no ideal density for search engines; write naturally.',
      ],
    },
    {
      h: 'Text messages and length limits',
      p: [
        'A single SMS holds 160 characters from the GSM alphabet. One character outside it, such as an emoji, a curly quote pasted from a word processor or “ç”, switches the whole message to Unicode, which holds 70 characters. Longer messages are split into parts of 153 or 67 characters. The count shown follows those rules exactly, including characters like € that take two places.',
        'The length limits compare your character count with common limits. X counts some characters, such as links and some Asian scripts, differently, so treat that one as a close guide.',
      ],
    },
  ],
  'compress-pdf': [
    {
      h: 'What gets smaller, and what does not',
      p: [
        'A PDF is a container of pages, fonts, drawings and pictures. Text and vector drawings are stored as compact instructions, so they are rarely the reason a file is large. Pictures are: a single page scanned at 300 dpi in colour can take several megabytes, and phone photos placed in a document are often far larger than they need to be on a page.',
        'This tool finds each picture, decodes it, scales it down if it is larger than the level allows, and writes it again as JPEG at the level’s quality. The new picture replaces the old one only if it is at least ten percent smaller, so pictures that are already compact are left exactly as they were. Unused objects are removed and uncompressed page data is compressed. If the result would still be larger than the original, you get the original back unchanged.',
      ],
    },
    {
      h: 'Pictures that are left alone',
      list: [
        'Black-and-white scans stored as JBIG2 or CCITT fax, which are already extremely small.',
        'CMYK pictures from print workflows, and pictures with unusual colour spaces, which could change colour if recompressed.',
        'Masks, tiny icons and pictures under 64 pixels, where there is nothing to gain.',
        'JPEG 2000 pictures, which need a different encoder.',
      ],
      p: ['Some pictures are kept exactly as they are. The report shows how many were recompressed out of how many were found, so you can see why a file did or did not shrink:'],
    },
    {
      h: 'Privacy',
      p: [
        'The PDFs people compress are often the ones they least want to share: tax returns, payslips, bank and mortgage statements, medical letters, passports and licences scanned for an application. Online compressors upload them to a server. Here the PDF is processed by WebAssembly in a sandboxed frame that is blocked from making any network request, and the compressed copy is saved straight to your device.',
      ],
    },
  ],
  'pdf-to-jpg': [
    {
      h: 'How the pages are drawn',
      p: [
        'Pages are rendered by pdf.js, Mozilla’s PDF engine that Firefox uses to show PDFs, running inside this tab. Each page is drawn onto a canvas at the resolution you choose, on a white background, and saved as JPG or PNG by our own WebAssembly encoder. Fonts embedded in the PDF are used, so pages look as they do in a PDF reader. Images inside the PDF, including JPEG 2000 and JBIG2 scans, are decoded too.',
        'The resolution sets the pixel size: a page is 8.5 by 11 inches for Letter, so 150 dpi gives 1275 by 1650 pixels. Very large pages are scaled down to stay within what browsers can draw, about 30 megapixels per page.',
      ],
    },
    {
      h: 'Choosing pages',
      p: ['Leave the Pages box empty to convert every page. For long documents the first 20 pages are pre-selected so the tab stays quick; type a range to change that. Examples: 1-3, 5 or 8-last or last.'],
    },
    {
      h: 'Privacy',
      p: [
        'Online PDF-to-image converters upload the whole document. Here the PDF is opened by pdf.js inside a frame that is blocked from the network, the images are created in memory, and they are saved straight to your device. pdf.js is used under the Apache License 2.0; its licence files are served alongside it.',
      ],
    },
  ],
  'jpg-to-pdf': [{ h: 'Why your photos keep their quality', p: ['Most converters decode each JPG and save it again inside the PDF, which compresses it a second time. This tool copies the original JPG data into the PDF and only tells the PDF how to place it, so not a single pixel changes. Phone photos carry an orientation tag; the tool reads it and rotates the picture on the page, so sideways photos come out upright. If the PDF is too big for an email, run it through Compress PDF, which shrinks photos in a controlled way.'] }, { h: "Page size and margins", p: ["A4 and US Letter pages scale each photo to fit inside the margins without cropping or stretching, which suits forms and documents someone will print. “Same as each image” makes every page exactly the size of its photo, with no white border, which suits photo albums and portfolios viewed on screen. “Match each image” orientation turns pages landscape for wide photos and portrait for tall ones, so nothing is shrunk to fit sideways."] }],
  'png-to-pdf': [{ h: 'Screenshots as evidence', p: ['A PDF of screenshots is a common way to send proof of a conversation, a payment or an error to a bank, landlord or support team. Each PNG goes onto its own page losslessly, so small text stays readable when zoomed. Order the screenshots by time before making the PDF; the file names are not changed or shown on the pages.'] }, { h: "Page size for screenshots", p: ["Phone screenshots are tall and narrow, so on an A4 or Letter page they appear small in the middle. Choose “Same as each image” to make each page the exact size of its screenshot, which keeps text at its real size when the PDF is opened on a computer. For desktop screenshots, A4 or Letter in landscape with a small margin usually reads best. Transparent parts of a PNG show the page colour, normally white."] }],
  'pdf-to-png': [{ h: 'Getting crisp images for slides', p: ['For a slide or document, 150 dpi is usually enough: a Letter page becomes 1275 pixels wide, wider than most slide layouts show it. Use 300 dpi only for print or when you will crop a small part of the page. To get just one diagram, convert its page and crop it with the Resize and crop tool.'] }, { h: "Turning a whole document into images", p: ["Converting every page of a long PDF at high resolution produces large files and takes a while, so long documents start with the first 20 pages selected. Type a range such as 21-40 to continue, or 1-last to do all of them. Each image is named after the PDF and its page number, for example report-page-7.png, so they sort in order in a folder or a ZIP. Pages that are mostly photos come out several times smaller as JPG; switch the format if size matters."] }],
  'webp-to-png': [{ h: 'Why websites use WebP', p: ['WebP is a format from Google that makes images smaller than JPG and PNG, so many sites, including large shops and news sites, serve their pictures as WebP. When you save one, you get a .webp file that older editors, some office apps and many upload forms do not accept. PNG is the safe choice when you want to edit the image or keep its transparency; it opens in every app.'] }, { h: "Converting many images at once", p: ["Add as many WebP files as you like, or drop a whole selection onto the tool. Each one is converted in turn and gets its own Download button, and “Download all as ZIP” saves them in a single file with the same names and a .png extension. Animated WebP files are converted to a still PNG of their first frame. If a file will not open, it may not be a real WebP despite its name; the tool says which files it could not read."] }],
  'webp-to-jpg': [{ h: 'When JPG is the better choice', p: ['Choose JPG over PNG for photos you want to share, print or upload: it keeps files small and every device and service accepts it. A quality of 90 keeps a converted WebP photo visually identical to the original. If the image has a transparent background, such as a product cut-out, pick a background colour that suits where it will be used, or convert to PNG instead.'] }, { h: "Converting many images at once", p: ["Drop a whole folder’s worth of WebP images onto the tool and they convert one after another, each with its own Download button, plus a single ZIP of all of them. File names stay the same with a .jpg extension. Changing the quality or background colour converts them all again, so you can compare sizes before downloading. Location and camera details are not copied into the new files."] }],
  'png-to-jpg': [{ h: 'Screenshots: PNG or JPG?', p: ['Screenshots of text, code and interfaces are best kept as PNG: they are small as PNG and JPG would blur the edges of letters. Screenshots of photos, maps, video frames and designs with gradients are where PNG files get large, and converting those to JPG gives the biggest savings with no visible change. The tool shows the size before and after, so you can keep whichever is smaller.'] }, { h: "Choosing the quality", p: ["Quality 90 is a good default: photos look the same and files are a fraction of the PNG size. Go down to 75 or 80 when the limit is tight, such as a 1 MB upload cap; differences show mainly in smooth gradients and around sharp text. Above 95 the files grow quickly for no visible gain. For a precise target size, the Compress image tool shows the result for each setting."] }],
  'jpg-to-png': [{ h: 'When PNG is required', p: ['Some sites and apps ask for PNG specifically: certain profile and avatar uploads, design templates, game and app asset pipelines, and documentation tools. Converting a JPG to PNG satisfies them without changing how the picture looks. The file is written in the smallest PNG type that holds it exactly, for example greyscale for black-and-white photos.'] }, { h: "Converting many images at once", p: ["Add or drop several JPG files and each becomes a PNG with the same name, ready to download one by one or together as a ZIP. Photos from phones are turned upright using their orientation tag before converting, so the PNG appears the right way up in every app, including those that ignore orientation tags. Location and camera details in the JPG are not copied into the PNG."] }],
  'avif-to-jpg': [{ h: 'Where AVIF files come from', p: ['AVIF is based on the AV1 video codec and is about half the size of a comparable JPG, so image services and some websites now serve pictures as AVIF, and some cameras and phones can save it. Right-click saves from those sites produce .avif files. Converting to JPG makes them usable in Word, PowerPoint, older photo editors and upload forms that only list JPG and PNG.'] }, { h: "If an AVIF file will not open", p: ["Very old browser versions cannot read AVIF; update the browser and try again. A file named .avif that came from a camera may actually be HEIF with a different codec, which only Safari can open. Animated AVIF files convert to a still image of their first frame. The tool lists any file it could not read, so the rest of a batch still converts."] }],
  'png-to-webp': [{ h: 'Using WebP on a website', p: ['Serve WebP to browsers with a plain img tag: every current browser supports it. Keep image dimensions close to the size the page displays them at, since a 3000-pixel image shown at 600 pixels wastes most of its bytes; the Resize tool helps. Lossy WebP is written by your browser’s encoder; browsers without one, such as some versions of Safari, produce lossless WebP instead.'] }, { h: "Lossy or lossless?", p: ["Use lossy WebP for photos, illustrations with gradients and large hero images: quality 75 to 85 is visually identical and far smaller. Use lossless for logos, icons, screenshots and anything with sharp edges or flat colours, where lossy compression can blur edges and lossless WebP is still smaller than PNG. Transparent backgrounds are kept in both modes, so product cut-outs work either way."] }],
  'png-to-ico': [{ h: 'Adding the favicon to your site', p: ['Upload the file to the top folder of your site so it is served at /favicon.ico; browsers and crawlers look there even without a link tag. To be explicit, add <link rel="icon" href="/favicon.ico" sizes="48x48"> to your pages. Start from a simple, bold logo at 256 pixels or more: fine detail disappears at 16 pixels, so a single letter or symbol usually reads best.'] }, { h: "Other icon files a site may want", p: ["Besides favicon.ico, phones use a 180-pixel PNG called apple-touch-icon.png when someone adds your site to their home screen, and modern browsers accept an SVG icon. You can make the 180-pixel PNG with the Resize and crop tool: crop to 1:1, set 180 × 180 and save as PNG. Keep the same simple design across all of them so your site is recognisable in tabs, bookmarks and home screens."] }],
  'sign-pdf': [
    {
      h: 'Three ways to make your signature',
      list: [
        'Type: write your name and pick a style. Quick, and fine for most everyday forms.',
        'Draw: sign with a mouse, a trackpad or your finger on a phone or tablet. The strokes are trimmed to the ink, with a clear background, so the signature sits over the page’s lines and text.',
        'Upload: take a photo of your signature on white paper. “Make white paper transparent” cuts the paper away, leaving only the ink, so it looks signed rather than pasted.',
      ],
      p: [],
    },
    {
      h: 'Placing it precisely',
      p: [
        'Each placement can be dragged anywhere on the page and resized from its corner without distortion. Select one and use the arrow keys to nudge it, or press Delete to remove it. Place the same signature on as many pages as the document needs, such as initials on every page of a lease, and tick the date option when a form asks for the date beside the signature.',
        'The position you see is converted to exact PDF coordinates when you download, including on pages that are rotated or cropped, so the signature lands where you put it in every PDF reader.',
      ],
    },
    {
      h: 'Electronic signatures and their limits',
      p: [
        'What this tool adds is a picture of your signature, which is what most people mean by “signing a PDF”. It is accepted for many agreements, forms and invoices. It is not a certificate-based digital signature, which uses cryptography to prove who signed and that nothing changed afterwards; some government, banking and real-estate processes require those and provide their own systems for them.',
        'Because the document never leaves your device, you can sign things you would not upload to a signing service: employment contracts, medical consent forms and financial documents.',
      ],
    },
  ],
  'organize-pdf': [
    {
      h: 'How the changes are saved',
      p: [
        'Rotation is stored as a property of each page, the way PDF readers expect, so it shows correctly everywhere and nothing is redrawn. Reordering and deleting build a new PDF from the pages you keep, in the order you set. Fonts, images and links on those pages are carried over unchanged, and anything used only by deleted pages is left out of the file, so deleting pages also makes the PDF smaller.',
      ],
    },
    {
      h: 'Tips for scanned documents',
      list: [
        'A stack fed into a scanner upside down: Rotate all right twice, then check.',
        'Duplex scans with blank backs: delete every blank page, then download.',
        'Pages scanned back to front: Reverse order puts the last page first.',
        'A single landscape page in a portrait document: rotate just that page.',
      ],
      p: [],
    },
    {
      h: 'Privacy',
      p: ['The thumbnails are drawn by pdf.js in this tab and the new PDF is assembled by WebAssembly in a frame that cannot reach the network. Nothing is uploaded, so it is safe for bank statements, contracts and records.'],
    },
  ],
  'remove-exif': [
    {
      h: 'What a photo can reveal',
      list: [
        'Location: GPS latitude and longitude, often accurate to a few metres, sometimes with altitude and direction.',
        'Device: phone or camera make and model, lens, and sometimes a serial number.',
        'Time: when the photo was taken and last edited, to the second.',
        'Software and comments: editing apps, captions, author names, copyright text (EXIF, XMP and IPTC).',
        'Previews: small copies of the photo that can survive cropping, so the cropped-out part is still in the file.',
      ],
      p: [],
    },
    {
      h: 'What is kept, and why',
      p: [
        'The orientation flag is kept, rewritten on its own, so photos from phones still appear upright; without it many apps would show them sideways. The colour profile is kept so colours do not shift. Everything else around the picture is removed, and the picture data itself is copied exactly. The tool checks the clean copy and shows what, if anything, is left: normally nothing identifying.',
      ],
    },
    {
      h: 'When to clean a photo',
      p: ['Before posting items for sale, listing a rental, sharing photos of children, sending pictures to someone you met online, or attaching photos to a public bug report or forum post. Photos sent as files by email or messaging apps usually keep all of their metadata.'],
    },
  ],
  'color-converter': [
    {
      h: 'The formats',
      list: [
        'HEX: #rrggbb, the most common form in CSS and design tools; 8 digits add transparency.',
        'RGB: red, green and blue from 0 to 255. rgb(194 24 91) is the modern CSS form; rgb(194, 24, 91) the classic one.',
        'HSL and HWB: hue in degrees with saturation and lightness, or whiteness and blackness. Handy for adjusting a colour by hand.',
        'OKLCH and OKLab: perceptual colour spaces from CSS Color 4. Equal steps in lightness look equally different, which makes them the best choice for palettes and accessible shades.',
        'CMYK: a rough print equivalent; real print values depend on the printer’s profile.',
      ],
      p: [],
    },
    {
      h: 'How contrast is calculated',
      p: [
        'WCAG measures the relative luminance of the two colours, a weighted mix of red, green and blue that matches how bright each looks, and divides the lighter by the darker, after adding 0.05 to each. The result runs from 1:1 (no contrast) to 21:1 (black on white). Suggestions keep the hue and chroma of your text colour in OKLCH and move only its lightness, the smallest change that reaches the target.',
      ],
    },
  ],
  'rotate-pdf': [{ h: 'Rotating only some pages', p: ['Use the per-page buttons for a document that mixes portrait and landscape pages, such as a report with wide tables, so only those pages turn. Rotate all is for scans that came out wrong as a whole. Each thumbnail shows its new angle, and the number under it notes the rotation, so you can check every page before downloading. You can also delete or reorder pages in the same step.'] }, { h: 'Why rotation sometimes does not stick', p: ['Rotating in a PDF viewer usually only changes how that viewer shows the file this time; it is not saved, so the next person sees it sideways again. This tool saves the rotation into the PDF itself, which every reader respects.'] }],
  'delete-pdf-pages': [{ h: 'Removing private pages before sending', p: ['When a form asks for “the first page of your bank statement” or “proof of address”, send only that page. Delete the other pages here, check the thumbnails of what remains, and download. Because the new PDF is built only from kept pages, nothing from the removed pages remains hidden in the file. For removing a part of a page, such as an account number, you need a redaction tool instead.'] }, { h: 'Deleting by page number', p: ['For long documents where you know the numbers, Split PDF lets you type the pages to keep, such as 1-4, 9-last, which is faster than clicking many thumbnails.'] }, { h: "Checking before you send", p: ["After deleting, scroll through the remaining thumbnails once more: the order is exactly what the downloaded PDF will contain. The page numbers under each thumbnail are the original numbers, which makes it easy to match them against a list such as “send pages 1 to 3 and 7”. Combine deleting with Rotate when a scan also has sideways pages, so the file needs only one pass."] }],
  'hex-to-rgb': [{ h: 'Reading a hex code by eye', p: ['Each pair of hex digits is one channel, from 00 (none) to ff (full). The first digit of each pair matters most: #f00 is pure red, #0f0 pure green, #00f pure blue, and equal pairs such as #777777 are greys. A code where all pairs are high, like #f4f1ea, is a light, soft colour; all low, like #1b1f2a, a dark one. The converter gives the exact numbers and the same colour in every other format.'] }, { h: 'Hex in design tools and code', p: ['Figma, Photoshop, Canva and most brand guides list hex codes; CSS, SVG and Android accept them directly, while some APIs, charting libraries and older apps want RGB numbers. iOS and macOS code often wants channels from 0 to 1: divide each RGB value by 255.'] }],
  'rgb-to-hex': [{ h: 'Where RGB values come from', p: ['Colour pickers in screen-capture apps, browser developer tools, Excel and Office, and many APIs report colours as three numbers from 0 to 255. Converting to hex gives the compact code that brand guides, CSS and design tools use. Values above 255 are capped, and decimals are rounded to the nearest whole step.'] }, { h: 'Checking the colour', p: ['The swatch shows the colour as your screen displays it, with the closest CSS colour name, and the contrast line shows how readable it is as text on white or black. If you are choosing a text colour, use the contrast checker below to make sure it passes WCAG.'] }, { h: "Short hex and named colours", p: ["When each pair of digits repeats, such as #ffcc00, CSS also accepts the 3-digit short form #fc0; the converter shows the full form, which every tool accepts. If your colour matches one of the 148 CSS colour names exactly, such as rgb(0 128 128) for teal, the name is shown too, and otherwise the closest name, which helps when describing a colour in words."] }],
  'contrast-checker': [{ h: 'Large text, exactly', p: ['WCAG counts text as large at 18 points (24 CSS pixels) and above, or 14 points (about 18.66 pixels) and above when bold. Headings usually qualify; body text, captions, form labels and buttons usually do not, so they need 4.5:1 for AA. Placeholder text in inputs needs the same contrast if it carries information.'] }, { h: 'Beyond the ratio', p: ['Contrast is one part of readable design. Do not rely on colour alone to show meaning, such as red for errors: add an icon or text. Check focus outlines and input borders against their surroundings too; they need 3:1. Very thin or very small fonts can be hard to read even when they pass, so give them extra contrast.'] }],
  'remove-background': [
    {
      h: 'How plain background mode works',
      p: [
        'The tool looks at the colours around the picture’s border and takes the most common one as the background, unless you click to choose. Starting from the edges, it spreads into every neighbouring pixel whose colour is within the tolerance of that background, measured in a perceptual colour space so that “close” matches what you see. Everything it reaches becomes transparent; everything else is kept. Pixels on the boundary fade out gradually and have the background’s tint removed, so edges stay smooth on any new background.',
        'Because it spreads from the edges, background-coloured areas enclosed by the subject, such as the inside of a ring or a white logo on a white product, are kept. Tick “Also inside shapes” to remove that colour everywhere.',
      ],
    },
    {
      h: 'How paper mode works',
      p: [
        'Paper is rarely evenly lit in a photo: one side is brighter, a hand or phone casts a shadow, and white paper looks grey. Paper mode estimates the brightness of the paper around every point, then keeps only what is clearly darker than its own surroundings: the ink. Faint pen edges become partly transparent, so strokes stay smooth instead of jagged. Ink keeps its own colour with the paper tint taken out, or can be set to pure black or blue.',
      ],
    },
    {
      h: 'Getting a clean result',
      list: [
        'Photograph or export the subject on a background as plain and different from it as possible.',
        'Start with a low tolerance and raise it until specks disappear; stop before the subject’s edges start to vanish.',
        'Click right next to the subject to pick the background colour at the edge, which is usually the one that matters.',
        'Large photos are processed at up to 3000 pixels on the long side, which keeps it quick.',
      ],
      p: [],
    },
  ],
  'transparent-signature': [{ h: 'Using your signature image', p: ['In Word or Google Docs, insert the PNG as a picture and set text wrapping to “in front of text” so it can sit on the signature line. In email, add it to your signature settings, keeping it small, about 200 pixels wide. For PDFs, Sign PDF places it directly on the page and can add the date. Because the background is transparent, the signature sits naturally on lines, boxes and coloured paper.'] }, { h: 'Black, blue or the pen’s own colour?', p: ['Many forms ask for blue ink so an original can be told from a copy, which is why blue is offered. Black prints most clearly and suits faxes and photocopies. Keeping the pen colour looks the most natural, as the scan of a real signature would.'] }],
  'remove-white-background': [{ h: 'White backgrounds in JPG files', p: ['JPG cannot store transparency, so logos sent as JPG always have a background, and compression adds faint grey and coloured specks to the white near edges. The tolerance setting decides how far from pure white a pixel may be and still be removed: around 20 to 40 suits most JPG logos. If a pale part of the design starts to disappear, lower it, or click the exact background colour.'] }, { h: 'After removing the white', p: ['Save as PNG to keep the transparency. To check the edges, choose a dark colour in the background selector and look for a light fringe; if there is one, raise the tolerance a little. The PNG can then go into slides, websites, print mock-ups, or Convert image to make a favicon or a WebP.'] }],
  'regex-tester': [
    {
      h: 'Reading the results',
      p: [
        'Matches are highlighted in the text in two alternating colours, so neighbouring matches stay distinguishable. The table lists each match with its position, counted in characters from the start of the text, and the text each capture group took. A group that did not take part in a match shows a dash, which is different from a group that matched an empty string. Without the g flag only the first match is found, as in JavaScript’s match() without g. The table shows the first 200 matches and the count stops at 1,000.',
      ],
    },
    {
      h: 'Find and replace',
      p: ['The replacement uses the same syntax as JavaScript’s String.replace, so you can paste it into code unchanged:'],
      list: [
        '$1, $2 … the text of a numbered group, up to $99.',
        '$<name> the text of a named group, written (?<name>…) in the pattern.',
        '$& the whole match; $` the text before it; $\' the text after it.',
        '$$ a literal dollar sign.',
      ],
    },
    {
      h: 'Regex flavour, and how it differs from yours',
      p: [
        'The engine is fancy-regex, which pairs Rust’s fast regex engine with a backtracking engine for the features that need one. Its syntax is the common Perl style shared by JavaScript, Python, Java, .NET and PCRE: classes, quantifiers, groups, named groups written (?<name>…) or (?P<name>…), look-ahead, look-behind of any length, back-references, atomic groups (?>…) and possessive quantifiers such as a++. Inline flags such as (?i) work.',
        'A few details differ from JavaScript. Here \\d, \\w and \\b understand all of Unicode, so \\d matches Arabic-Indic digits and \\w matches é; in JavaScript they are ASCII-only. JavaScript has no atomic groups, possessive quantifiers or inline flags, and its sticky (y) flag has no equivalent here. Python’s $ also matches before a final line break; here, as in JavaScript, it does not unless you use the m flag. Test once in your target language when the edge cases matter.',
      ],
    },
    {
      h: 'Patterns that never finish',
      p: [
        'Patterns such as (a+)+$ can take exponential time in backtracking engines when the text almost matches, and this has taken down real websites. Here, patterns without look-around or back-references run on a linear-time engine that cannot blow up. Patterns that need backtracking have a limit of a million steps; past it, the tool stops and says so instead of freezing the tab. If you see that message, make nested repeats more specific or use an atomic group.',
      ],
    },
    {
      h: 'Common mistakes',
      list: [
        'Forgetting to escape . ? + * ( ) [ ] { } | ^ $ and \\ when you mean the character itself, as in \\. for a dot.',
        'Greedy .* running past where you meant to stop. Use .*? or a negated class such as [^,]*.',
        'Anchors without the m flag: ^ and $ match only at the start and end of the whole text.',
        'Validating email addresses or URLs with a strict pattern. Real addresses are more varied than most patterns allow; check the format loosely and confirm by sending a message.',
      ],
      p: [],
    },
  ],

  'url-encoder': [
    {
      h: 'Why URLs need encoding',
      p: [
        'A URL may only contain a limited set of ASCII characters, and some of them have jobs: / separates path segments, ? starts the query, & and = separate parameters, # starts the fragment. Anything else, and any of those characters used as data, is written as % followed by two hex digits for each byte of its UTF-8 form. So a space becomes %20, & becomes %26 and é, which is two bytes in UTF-8, becomes %C3%A9.',
      ],
    },
    {
      h: 'Choosing the right encoding',
      list: [
        'Component, like JavaScript’s encodeURIComponent: for one value going into a query parameter or path segment. It escapes everything except letters, digits and - _ . ! ~ * \' ( ).',
        'Whole URL, like encodeURI: for a complete URL that may contain spaces or accented letters. It keeps the delimiters : / ? # & = intact, so it must never be used on a single value.',
        'Form data (application/x-www-form-urlencoded): what HTML forms send. Spaces become + and everything except letters, digits and * - . _ is escaped.',
      ],
      p: ['Most encoding bugs come from using the whole-URL variant on a value: an & inside the value then splits it into two parameters.'],
    },
    {
      h: 'How URLs are parsed here',
      p: [
        'Parsing follows the WHATWG URL Standard, the rules browsers use, so the parts you see are the parts a browser would send. Hosts are lower-cased, default ports are dropped, and an internationalised domain is shown both in its xn-- (Punycode) form and in Unicode, which helps spot look-alike phishing domains. A URL without a scheme is read as https. A text that starts with ? or looks like a=1&b=2 is read as a query string on its own.',
      ],
    },
    {
      h: 'Editing parameters and removing tracking',
      p: [
        'Parameter names and values are shown decoded. Edit them in the table, add or remove rows, or sort them, and the URL below is rebuilt with correct form encoding. Remove tracking drops parameters that only identify a campaign or click: utm_ tags, fbclid, gclid, msclkid, mc_eid, _hsenc and similar. Check the result still works, since a few sites use their own parameter names for real content.',
        'When a parameter appears more than once the tool says so, because servers disagree: PHP keeps the last value, many Java and Node frameworks keep the first or all of them. That difference is behind a class of security bugs called parameter pollution.',
      ],
    },
    {
      h: 'Decoding problems the tool points out',
      list: [
        'A % not followed by two hex digits: the text was not encoded, or was cut. It is left as it is.',
        'Bytes that are not valid UTF-8, often because an old system encoded text as Latin-1.',
        'Double encoding, where %20 became %2520. Use Decode again, then fix the code that encodes twice.',
      ],
      p: [],
    },
  ],

  'password-generator': [
    {
      h: 'Where the randomness comes from',
      p: [
        'Every character and word is chosen with bytes from crypto.getRandomValues, the cryptographically secure generator built into your browser and seeded by your operating system. The engine does not use Math.random, and it picks from the character set by rejection sampling, so no character is more likely than another. The tool page runs in a sandbox that blocks network requests, and nothing is stored, so a generated password exists only on your screen until you copy it.',
      ],
    },
    {
      h: 'What entropy means',
      p: [
        'Entropy in bits measures how many guesses an attacker who knows exactly how the password was made would need: each extra bit doubles it. A random password scores its length times log2 of the number of possible characters, so 20 characters from 87 gives about 129 bits. A passphrase scores about 12.9 bits per word from the 7,776-word list, so six words give about 77.5 bits. Capitalising words adds nothing, because the attacker knows you did it.',
        'Length matters more than variety. Adding symbols to a 12-character password of letters and digits adds about 7 bits; making it four characters longer adds about 24.',
      ],
    },
    {
      h: 'Passwords or passphrases',
      list: [
        'Passwords in a password manager: random characters, 20 or more. You never type them.',
        'Master password, disk encryption, Wi-Fi: a passphrase of six or more words, which you can type and remember.',
        'API keys and machine secrets: 32 or more random characters, or 128 bits or more.',
        'Sites with strict rules: switch character sets on or off, or edit the symbol list to match what the site accepts.',
      ],
      p: [],
    },
    {
      h: 'How the strength check works',
      p: [
        'For a password you type, the tool looks for what attackers try first: very common passwords, words from its 7,776-word list, letter swaps such as @ for a, keyboard and alphabet sequences, repeated characters and years. Each part found is scored by how few guesses it takes, and the rest as random characters. It then estimates the time to guess at three speeds, from a website that limits attempts to a stolen fast hash attacked with graphics cards.',
        'Treat it as an upper bound. Real attackers use breach lists with billions of passwords and dictionaries far larger than this one, which no offline tool can match. A password a person made up is almost always weaker than its length suggests; one made by this generator is exactly as strong as its entropy says.',
      ],
    },
    {
      h: 'Word list credit',
      p: ['Passphrase words come from the EFF Large Wordlist by the Electronic Frontier Foundation, licensed under CC BY 3.0 US. The words were chosen to be familiar and easy to type.'],
    },
  ],

  'cron-expression': [
    {
      h: 'How a cron expression is read',
      p: [
        'Standard cron has five fields separated by spaces: minute, hour, day of month, month and day of week. A job runs at every minute where all the fields match. Each field takes a value, a list (1,15), a range (1-5), a step (*/10 or 0-30/10), or * for any value. Months and days can be written as names, JAN–DEC and SUN–SAT. Shortcuts such as @hourly, @daily, @weekly, @monthly and @yearly stand for common schedules, and @reboot runs once when the cron daemon starts.',
      ],
    },
    {
      h: 'The flavours it understands',
      list: [
        'Unix and Linux cron, crontab files, Kubernetes CronJob and GitHub Actions: five fields, Sunday is 0 or 7.',
        'Spring @Scheduled: six fields, with seconds first.',
        'Quartz: seconds first, an optional year last, Sunday is 1, ? in one of the day fields, plus L (last), W (nearest weekday) and # (such as 6#3, the third Friday).',
        'AWS EventBridge: six fields with the year last, wrapped in cron( ), with Sunday as 1 and ? in one day field.',
      ],
      p: ['Detect flavour picks one from the number of fields and the use of ?, and says which it chose. The same digits can mean different days: 2 is Tuesday in Unix cron and Monday in Quartz and AWS, so choose the flavour yourself when in doubt.'],
    },
    {
      h: 'Traps the tool warns about',
      list: [
        'Day of month and day of week both set: standard cron runs when either matches. 0 9 1 * 1 runs on the 1st and on every Monday.',
        'Days that some months lack: a job for the 31st skips every 30-day month and February.',
        'Steps restart at each hour or day: */40 in the minute field runs at :00 and :40, so the gap after :40 is only 20 minutes.',
        'Schedules that never run, such as 30 February.',
      ],
      p: [],
    },
    {
      h: 'Time zones and daylight saving',
      p: [
        'Cron has no time zone of its own: it uses the zone of the machine or service that runs it, which on servers and in most cloud schedulers is UTC. GitHub Actions schedules always run in UTC. Kubernetes CronJob and EventBridge Scheduler let you set a zone. Choose that zone in Runs in, and the next run times are shown in it, with UTC beside them.',
        'When clocks spring forward, times inside the skipped hour do not exist; the tool marks them. Linux cron runs such jobs just after the change, and when clocks fall back it does not repeat a job at a fixed time in the repeated hour. Other schedulers behave differently, so avoid scheduling important jobs between 01:00 and 03:00 local time, or schedule them in UTC.',
      ],
    },
  ],

  'iban-validator': [
    {
      h: 'How an IBAN is built',
      p: [
        'An International Bank Account Number has three parts. The first two letters are the ISO country code. The next two digits are check digits. The rest, called the BBAN, is the domestic account number in that country\'s own format, which usually includes a bank code and sometimes a branch code. Every country has a fixed total length: 22 characters for Germany and the United Kingdom, 18 for the Netherlands, 27 for France and Italy, and as few as 15 for Norway. IBANs are printed in groups of four for readability, but the spaces are not part of the number.',
      ],
    },
    {
      h: 'How the check digits work',
      p: ['The check digits make almost every typing mistake detectable. The calculation is simple enough to do by hand:'],
      list: [
        'Move the first four characters (country code and check digits) to the end.',
        'Replace each letter with a number: A is 10, B is 11, and so on to Z, which is 35.',
        'Treat the result as one long whole number and divide it by 97.',
        'If the remainder is 1, the check digits are correct.',
      ],
    },
    {
      h: 'What a passing check does and does not prove',
      p: [
        'A pass means the IBAN has the right length for its country and its check digits agree with the rest of the number. That catches any single wrong character and almost all swapped pairs. It does not mean the account exists, is open, or belongs to the person you expect. Confirming that needs the receiving bank or a payee verification service.',
        'When the check digits are wrong, the tool shows what they would be for the account part as typed. If the expected digits are close to the ones you have, the mistake is probably in the check digits; if not, look for a typo in the account part. Letters and digits that look alike, O and 0 or I and 1, are the usual culprits.',
      ],
    },
    {
      h: 'Test IBANs',
      p: [
        'Developers need IBANs that pass validation for test data, form testing and demos. The generator builds random account parts in the right shape for the chosen country and computes correct check digits. They are not real accounts, though a random number can by chance match one, so use them only in test systems and never to send money.',
      ],
    },
    {
      h: 'Canada and the United States',
      p: [
        'Neither country uses IBANs. A Canadian account is identified by a five-digit branch transit number, a three-digit institution number and the account number. For a wire from abroad, the sender usually needs the receiving bank\'s BIC (SWIFT code) and the account details in that domestic form.',
      ],
    },
  ],

  'luhn-check': [
    {
      h: 'How the Luhn algorithm works',
      p: ['The last digit of a Luhn-protected number is a check digit calculated from all the others. To test a number:'],
      list: [
        'Starting from the rightmost digit and moving left, double every second digit (the second from the right, the fourth, and so on).',
        'If doubling gives a two-digit number, add its digits together, or equivalently subtract 9.',
        'Add up all the digits, doubled and undoubled.',
        'If the total ends in 0, the number passes.',
      ],
    },
    {
      h: 'A worked example',
      p: [
        'Take 7992739871 and find its check digit. Doubling every second digit from the right of the full eleven-digit number means doubling 1, 8, 3, 2 and 9 in the payload. They become 2, 16→7, 6, 4 and 18→9. Adding those to the undoubled digits 7, 9, 7, 9 and 7 gives 67. The check digit is the amount needed to reach the next multiple of ten, so it is 3, and the full number is 79927398713. Paste it above to see it pass, then change any single digit to see it fail.',
      ],
    },
    {
      h: 'What it catches',
      p: [
        'Luhn detects every single-digit mistake and almost every swap of two neighbouring digits; the one swap it misses is 09 and 90. It is a guard against typing errors, not a security feature. About one random number in ten passes, so a passing number tells you nothing about whether it was issued.',
      ],
    },
    {
      h: 'Where Luhn is used',
      list: [
        'Payment card numbers.',
        'Canadian Social Insurance Numbers (nine digits).',
        'IMEI numbers that identify mobile phones (fifteen digits).',
        'Many loyalty, gift card and account numbering schemes.',
      ],
      p: ['The tool notes when a number has the length of a SIN or an IMEI. The first digit\'s meaning comes from the ISO/IEC 7812 industry list, which is a broad category, not an issuer lookup.'],
    },
    {
      h: 'Why the generator skips card ranges',
      p: [
        'Numbers starting 2 to 6 fall in ranges allocated to payment card issuers. Random Luhn-valid numbers in those ranges can collide with real cards, so the generator refuses them. Card payment providers publish test card numbers that their sandboxes accept and that never move money; use those for checkout testing. For anything else, such as test SINs in a non-production system or sample account numbers, choose a prefix such as 99 or 000.',
      ],
    },
  ],

  'iso20022-viewer': [
    {
      h: 'ISO 20022 in brief',
      p: [
        'ISO 20022 is the international standard for financial messages. Payments systems around the world have moved to it, including cross-border bank payments and Canada\'s Lynx high-value system. Messages are XML documents whose names describe their purpose: pain for payment initiation from a customer to a bank, pacs for clearing and settlement between banks, and camt for cash management such as statements and reports. The digits that follow name the message and its version, so pacs.008.001.08 is version 8 of the bank-to-bank customer credit transfer.',
      ],
    },
    {
      h: 'The messages this viewer summarises',
      list: [
        'pacs.008: a credit transfer between financial institutions on behalf of customers. Each transaction has a debtor, a creditor, their accounts and their banks (agents).',
        'pacs.009: a credit transfer between financial institutions for their own account, where the parties are banks rather than customers.',
        'camt.053: an end-of-day account statement from a bank to its customer, with balances and the entries booked to the account.',
      ],
      p: ['Any other ISO 20022 message is still parsed and shown as a tree of elements, which is often enough to find a field quickly.'],
    },
    {
      h: 'The identifiers you will look for',
      list: [
        'MsgId identifies the message as a whole and is set by the sender.',
        'EndToEndId is set by the original payer and travels unchanged to the payee, so it is the reference to search for when tracing a payment.',
        'TxId is set by the first bank to identify the transaction between banks.',
        'UETR is a unique end-to-end transaction reference in UUID form (version 4, lower case). The viewer warns if one does not have that shape.',
      ],
      p: [],
    },
    {
      h: 'The checks',
      p: [
        'For credit transfers the viewer compares the number of transactions and the total amount declared in the group header with the transactions actually present. A mismatch is a common reason for rejection, and it is easy to introduce by editing a test file by hand. It also warns when a party\'s address is given only as free-text lines; many payment networks are phasing those out during 2025 and 2026 in favour of structured or hybrid addresses with at least a town and country.',
        'For statements it reconciles each account: the opening booked balance, plus booked credits, minus booked debits, should equal the closing booked balance. Pending entries are listed but left out of the sum, as they are not yet booked. It also checks the entry count against the statement summary when one is present. Amounts are added as exact decimals, not floating point, so a one-cent difference is a real difference.',
      ],
    },
    {
      h: 'Why offline matters here',
      p: [
        'Payment messages carry names, account numbers, addresses and remittance text. Pasting them into a website that uploads them can breach bank policy and privacy law. This viewer runs as WebAssembly in a sandboxed frame that cannot make network requests, so production files can be inspected without the data leaving your computer. Your organisation\'s own data handling rules still apply.',
      ],
    },
  ],

  'add-page-numbers': [
    { h: 'Formats and where to put them', p: ['Bottom centre with a plain number is the most common choice for reports and books. Page 1 of 9 suits contracts, statements and anything that will be printed and handled loose, since a missing page is obvious. Bottom right is usual for business documents and court bundles, and top right suits academic papers that also carry a running head. The {n} and {total} parts of the format are replaced on each page, so “Page {n} of {total}” becomes Page 3 of 12.'] },
    { h: 'Covers, front matter and continuing numbers', p: ['Tick “Leave the first page unnumbered” for a cover; numbering then begins on page two, with the number you set in Start at. For a document with a contents page and preface, type the pages to number, such as 4-last, and set Start at to 1. If this file continues a bundle, set Start at to the next number so the pages run on.'], list: ['Pages box: 1-3, 7, 10-last, or leave empty for all pages.', 'Start at: the number printed on the first numbered page.', 'Margin: the distance from the page edge in millimetres; 10 to 15 mm keeps numbers clear of printer margins.'] },
    { h: 'What happens to the PDF', p: ['The numbers are written as real text in Helvetica, a font every PDF reader has, so the file grows by only a few kilobytes and the numbers can be searched and selected. Existing text, images, links and form fields are left exactly as they were. Pages turned with a Rotate setting get numbers that read upright as the page is displayed. Pages of different sizes each get their numbers in the right place for their own size.'] },
  ],
  'watermark-pdf': [
    { h: 'Choosing the look', p: ['A single diagonal mark at 45 degrees with 15 to 25% opacity is the classic CONFIDENTIAL or DRAFT stamp: obvious, yet the page stays readable. Tiled repeats smaller text across the page, which is harder to crop out of a screenshot and suits copies sent to one person. Grey or red are the usual colours; a light colour behind the content looks the most professional.'] },
    { h: 'On top or behind', p: ['On top places the watermark over everything, so it also crosses photos and filled boxes; with low opacity text remains legible. Behind places it under the page content, so text is perfectly crisp, but on scanned pages, which are one big picture, a mark behind the content is hidden. Use on top for scans.'] },
    { h: 'Tips for traceable copies', p: ['To know who leaked a document, watermark each copy with the recipient and date, such as “Prepared for A. Example, 3 March”, and keep a list. Combine with Protect PDF if the content must stay confidential: a watermark labels a document, a password stops people reading it.'], list: ['Pages box: watermark only some pages, such as 2-last to keep the cover clean.', 'Presets: CONFIDENTIAL, DRAFT, COPY, SAMPLE, DO NOT COPY and PAID.', 'The text is real text in the PDF, so the file grows by only a few kilobytes.'] },
  ],
  'protect-pdf': [
    { h: 'Choosing a good password', p: ['Length matters most. Twelve or more mixed characters, or four or five unrelated words such as “maple-orbit-tunnel-cedar”, cannot practically be guessed, even by someone who tries billions of passwords. Dates of birth, names and phone numbers are the first things an attacker tries. Do not send the password in the same email as the file: text it, say it on the phone, or agree on it in advance.'] },
    { h: 'Opening password and permissions', p: ['The password you type is the opening password: without it the file is unreadable, because its contents are encrypted. The permissions (print, copy, edit) are flags that PDF readers honour after it is opened. An owner password, under More options, is the one that would let someone change those permissions; if you leave it empty a long random one is made, so nobody, including you, can lift the restrictions with a reader.'] },
    { h: 'Compatibility', p: ['AES-256 encryption, introduced with PDF 2.0 and Acrobat X, opens in Adobe Acrobat and Reader, Apple Preview, Chrome, Edge, Firefox, Microsoft Edge on phones, and iOS and Android readers. Very old software from before about 2010 may not open it. Already-protected PDFs are refused: unlock them first, then protect again with the new settings.'], list: ['Contents, images and attachments are encrypted.', 'The page count and file size remain visible, as in all encrypted PDFs.', 'Your password is never stored or sent; reloading the page forgets it.'] },
  ],
  'unlock-pdf': [
    { h: 'Common passwords on official PDFs', p: ['Banks, payroll providers and tax portals that send protected statements usually explain the password in the email: often a date of birth in a set format (such as DDMMYYYY), the last digits of an account or phone number, a customer number, or a combination of a name and a date. Check the email or letter that came with the file. Typing the format exactly matters, including capital letters.'] },
    { h: 'Two kinds of protection', p: ['A PDF can have an opening password, which encrypts the contents, or only an owner password, which opens freely but blocks printing, copying or editing in well-behaved readers. The tool tells you which kind the file has. Restriction-only PDFs are unlocked without a password, since their contents can already be read; for files with an opening password you must type it.'] },
    { h: 'After unlocking', p: ['The new PDF has no encryption at all, so treat it like any unprotected document: store it somewhere safe and delete copies you no longer need. You can now merge it, compress it, sign it or split it with the other PDF tools. To send it on securely, protect it again with a password of your choice.'], list: ['Wrong password: the tool says so and nothing is saved.', 'The page content, fonts, links and form fields are kept unchanged.', 'Nothing is uploaded; your password is used only in this tab.'] },
  ],
  'qr-scanner': [
    { h: 'What a QR code can contain', p: ['A QR code is just text, but apps recognise a few standard forms, and so does this scanner.'], list: ['Links: shown with the website name, which is what matters for safety.', 'Wi-Fi: network name, password and security type, ready to copy.', 'Contact cards (vCard and MeCard): name, phone, email and organisation.', 'Email, phone and SMS: the address or number and any prepared message.', 'Payment codes: shown as text, so you can check the details before paying.', 'Anything else: shown as plain text to copy.'] },
    { h: 'Spotting a malicious code', p: ['Fake QR stickers on parking meters, posters and restaurant tables send people to look-alike sites that take card details. Before you open a link, check the website name shown here: it should be the organisation’s real domain, not a near spelling, an unexpected country ending or a long random name. The scanner points out link shorteners and raw IP addresses, which hide where a link really goes.'] },
    { h: 'Getting a good read', p: ['Codes are found in photos at an angle, in inverted (light on dark) designs and at small sizes, and several codes in one picture are all listed with an outline on the image. If nothing is found, crop closer, make sure the whole square including the three corner markers is in the picture, and avoid glare. Very damaged codes may still fail; QR codes can only repair up to about 30% of damage.'] },
  ],
  'barcode-generator': [
    { h: 'Check digits explained', p: ['The last digit of an EAN or UPC code is a check digit computed from the others, so a scanner can detect a misread. Type 12 digits for EAN-13, 11 for UPC-A or 7 for EAN-8 and the tool adds it; type the full number and it is verified, with the correct digit shown if yours is wrong. Code 128 has an internal checksum that scanners verify automatically and is not printed.'] },
    { h: 'Printing barcodes that scan', p: ['Print in black on white or a light colour; red, yellow and orange bars are invisible to many laser scanners. Keep the blank quiet zone to the left and right: the generated images include it, so do not crop it away. An EAN-13 at its nominal size is about 37 mm wide; it can be scaled from 80% to 200%. Always test-scan a printed sample before a full run.'], list: ['SVG: exact bar widths at any size; best for packaging artwork.', 'PNG: choose the large size for print, about 600 dpi at nominal width.', 'Height: shorter bars still scan; very short ones need a careful scanner.'] },
    { h: 'Which code for which job', p: ['EAN-13 and UPC-A identify retail products and need a GS1 licensed number to be accepted by shops. EAN-8 is for packs too small for EAN-13. Code 128 is the general-purpose code for shipping labels, warehouse locations, serial numbers and asset tags, and fits more text in less width. Code 39 is older and wider but supported by almost every scanner, and is common on ID badges and in manufacturing.'] },
  ],
  'compress-image-to-20kb': [
    { h: 'How the tool reaches 20 KB', p: ['It encodes the picture as JPEG and searches the quality setting from high to low, keeping the highest quality that comes in under the limit. Only when even modest quality is too big does it reduce the pixel size, step by step, and then search again. The result line tells you the quality and size it settled on, so you know what you are sending.'] },
    { h: 'Typical form requirements', p: ['Exam and recruitment portals commonly ask for a photo of 20 to 50 KB at around 200 × 230 pixels and a signature of 10 to 20 KB at around 140 × 60 pixels, in JPG. Requirements vary by form, so read the instructions and resize first if exact pixels are specified.'], list: ['Photo: plain light background, face filling most of the frame.', 'Signature: black or blue ink on white paper, cropped close.', 'Use Transparent signature first if a scan of a signature has a grey background.'] },
  ],
  'compress-image-to-50kb': [
    { h: 'How the tool reaches 50 KB', p: ['Each picture is saved as JPEG at the highest quality that fits under 50 KB. The tool tries quality first, because lowering quality slightly costs less detail than shrinking the picture. If that is not enough, it reduces the width and height in steps and tries again. The result shows the final size, the quality and the pixel dimensions.'] },
    { h: 'Documents and certificates', p: ['For scanned certificates and ID cards under 50 KB, a width of 800 to 1000 pixels is usually readable. Crop to the document edges first, since a dark table or desk around the page wastes bytes. Greyscale scans compress far better than colour if the form allows them.'], list: ['Hold to see original compares before and after.', 'Several files can be done at once and saved as a ZIP.', 'Location and camera details are removed from the output.'] },
  ],
  'compress-image-to-100kb': [
    { h: 'How the tool reaches 100 KB', p: ['A phone photo of 12 megapixels cannot fit in 100 KB at full size without looking blocky, so after trying quality settings the tool scales it to the largest size that still looks good at the limit, usually 1200 to 1600 pixels wide. That is more than any profile picture or form preview shows. The final quality and size are reported for each picture.'] },
    { h: 'When to choose another target', p: ['For email attachments and chat, 200 to 500 KB keeps photos sharp enough to zoom. For website images, the right size depends on how large the image is shown; resize to the displayed width first and then compress. For print, avoid strong compression altogether.'], list: ['Choose Other size to type any limit in KB.', 'WebP output is offered where the browser supports it, and is smaller still.', 'Your photos stay on your device.'] },
  ],
  'compress-pdf-to-1mb': [
    { h: 'How the target is reached', p: ['The tool has a ladder of settings, from keeping pictures at full size with high quality down to small pictures at low quality. It first checks whether the strongest setting can reach 1 MB at all, then searches the ladder for the gentlest setting that fits, so it does not compress more than necessary. The result names the picture size and quality used.'] },
    { h: 'If it does not fit', p: ['A PDF whose size comes mostly from fonts, vector drawings or many pages of text cannot be squeezed much further, because those parts are already compact and are never degraded. The tool then says so and gives you the smallest version. Splitting the document into parts, removing pages, or scanning again in greyscale at a lower resolution are the usual ways forward.'], list: ['Text and vector graphics are never rasterised.', 'Links, bookmarks and form fields are kept.', 'Your PDF stays in your browser.'] },
  ],
  'compress-pdf-to-500kb': [
    { h: 'How the target is reached', p: ['Starting from the gentlest setting that could work, the tool recompresses the scanned pages and photos inside the PDF at decreasing sizes and qualities until the whole file is under 500 KB, searching so that it needs only a few attempts. Everything else in the PDF, including text, is left unchanged. The note under the result explains what was done.'] },
    { h: 'Scanning documents to fit small limits', p: ['If you control the scan, 150 to 200 dpi in greyscale gives clean, readable pages at a fraction of the size of a 300 dpi colour scan. Phone scanner apps often produce very large PDFs; running them through this tool typically shrinks them five to ten times.'], list: ['One page per document is often what portals expect; use Split PDF if needed.', 'Check the downloaded file by zooming in before you upload it.', 'Your PDF is never uploaded.'] },
  ],
  'number-base-converter': [
    { h: 'How bases work', p: ['A base says how many digits there are before you carry. Decimal has ten (0 to 9), binary two (0 and 1), octal eight and hexadecimal sixteen, using A to F for ten to fifteen. Each place is worth the base times the place to its right, so in hex 1F is 1 × 16 + 15 = 31. Bases above 10 keep going through the alphabet; base 36 uses all of 0 to 9 and A to Z, which is why it appears in short links and IDs.'] },
    { h: 'Reading what programmers write', p: ['Code marks the base with a prefix: 0x for hex (0xFF), 0b for binary (0b1010) and 0o for octal (0o755). With “Detect” chosen, the converter reads those prefixes and treats everything else as decimal. Long numbers are easier to check in groups, so the binary result is also shown in fours and the hex result in bytes.'], list: ['Spaces, commas, underscores and apostrophes between digits are ignored: 1_000_000 and 1,000,000 both work.', 'Negative numbers keep their sign in every base; the fixed-size table shows the bits a program would store.', 'The value is exact at any length: nothing is rounded through floating point.'] },
  ],
  'binary-to-decimal': [
    { h: 'Place values in binary', p: ['From the right, binary places are worth 1, 2, 4, 8, 16, 32, 64 and 128 for the first byte, doubling each time. To read a binary number, add the place values where the digit is 1. Eight bits hold 0 to 255, sixteen hold 0 to 65,535, and every extra bit doubles the range.'] },
    { h: 'Signed or unsigned?', p: ['The same bits can mean two numbers. As an unsigned value, 1000 0000 is 128. A program that stores signed 8-bit numbers reads it as −128, because the top bit counts as negative in two’s complement. The table under the result shows both readings for 8, 16, 32 and 64 bits, so you can match what your code or device expects.'] },
  ],
  'text-to-binary': [
    { h: 'From letters to bytes', p: ['Computers store text as numbers. In UTF-8, the encoding used by almost every web page and modern file, each basic English letter, digit and punctuation mark is one byte, the same as in ASCII: A is 65, or 0100 0001 in binary and 41 in hex. Other letters and symbols take more bytes, so the byte count can be higher than the number of characters.'] },
    { h: 'Decoding codes you were given', p: ['Choose the kind of codes, binary, hex, decimal or octal, and paste them. Spaces, commas and line breaks between codes are all fine, and hex may come with 0x or \\x in front. Binary or hex run together without spaces is split into whole bytes. If the bytes do not form valid UTF-8, the tool says so rather than guessing.'], list: ['Binary codes are shown as eight digits per byte, with leading zeros.', 'Decoding never sends your text anywhere; it is done in this tab.'] },
  ],
  'image-color-picker': [
    { h: 'Picking exactly the colour you want', p: ['Point at the picture and a magnifier shows the pixels around the pointer, with the chosen one outlined, so you can land on a single pixel of a thin line or a small icon. On a phone, touch and drag: the magnifier follows your finger and the colour is picked when you lift it. With a keyboard, focus the picture and use the arrow keys (Shift moves ten pixels) and Enter.'], list: ['“Average of 3 × 3” or “5 × 5” evens out the noise in photos.', 'Every colour you pick is kept in a list to copy at once.', 'Phone photos are shown upright, as taken.'] },
    { h: 'Main colours and palettes', p: ['The main colours are found by grouping all the picture’s pixels by similarity and taking each group’s average, the median cut method used by many image tools. Each colour is shown with the share of the picture it covers, largest first. Choose 5, 8 or 12 colours, click one to see its codes, and copy the set as a list of HEX codes or as CSS custom properties for a stylesheet.'] },
    { h: 'Why colours may differ from the original design', p: ['A photo or screenshot only holds the colours as they were captured or displayed. JPEG compression shifts colours slightly, screens with wide colour ranges can be captured differently, and shadows and lighting change how a printed colour photographs. For a brand colour, use the value from the design file when you have it, and the picked value as a close match when you do not.'] },
  ],
  'compress-pdf-to-2mb': [
    { h: 'Getting documents under 2 MB', p: ['The tool first checks whether its strongest setting can reach 2 MB, then searches for the gentlest setting that fits, so photos and scans are compressed as little as possible. Text, fonts, vector drawings, links and bookmarks are kept exactly as they were. The result shows the size before and after, and both files side by side, scrolling together, zoomed in on the part of page 1 with the most detail.'] },
    { h: 'When a portal says “2 MB per file”', p: ['If the portal accepts several files, splitting a long document into parts often gives better quality than compressing all of it hard. For scans you make yourself, 200 dpi greyscale is usually readable and small. Check the downloaded PDF by zooming in on small print, such as passport numbers and dates, before you upload it.'], list: ['Password-protected PDFs need unlocking first.', 'Your documents stay in your browser.'] },
  ],
  'compress-pdf-to-4mb': [
    { h: 'How the 4 MB target is reached', p: ['The tool works through a ladder of settings, from full-size pictures at high quality to smaller pictures at lower quality, and keeps the gentlest one under 4 MB. A 4 MB limit leaves room for good quality, so most documents keep their photos at full size and are only recompressed. The note under the result names the picture size and quality used.'] },
    { h: 'Email attachments', p: ['Mail services limit the whole message, not just the file, and encoding an attachment for email adds about a third to its size. A 4 MB PDF can therefore come close to a 5 or 6 MB message limit. If a message bounces, compress to a smaller target such as 2 MB.'] },
  ],
  'compress-pdf-to-5mb': [
    { h: 'How the 5 MB target is reached', p: ['The tool tries its settings and keeps the gentlest one that brings the file under 5 MB. Only the photos and scans inside the PDF are recompressed, and very large ones are scaled down only if needed. Everything else, including text and form fields, is left as it was, so the result reads and prints like the original.'] },
    { h: 'Large scanned documents', p: ['Scanner apps on phones often save every page as a large colour photo, so a 20-page document can reach 50 MB. Most of that is detail no one needs to read the page, and the tool can usually bring it under 5 MB with little visible change. Zoom in on the side-by-side view to check fine print before sending.'], list: ['Text in digital PDFs is never turned into pictures.', 'If the limit cannot be met, the smallest version is offered.', 'Nothing is uploaded.'] },
  ],
  'sql-formatter': [
    { h: 'How the layout works', p: ['Each main clause, SELECT, FROM, WHERE, GROUP BY, ORDER BY and the rest, starts its own line, and what belongs to it is indented beneath. Columns in a long list go one per line, which makes added or removed columns easy to see in a code review. Choose “Short lists on one line” to keep short lists such as IN (1, 2, 3) together. Several statements are separated by a blank line.'], list: ['Keywords can be written in capitals, in lower case or left as typed; names and text in quotes are never changed.', 'Comments stay where they were, and -- comments still end their line.', 'Minify puts everything on one line and turns -- comments into /* */ comments so the query still works.'] },
    { h: 'Dialects and quoting', p: ['Standard SQL quotes text with single quotes and names with double quotes. MySQL and MariaDB also use `backticks` for names and allow a backslash to escape a quote in a string, as in \'it\\\'s\'. SQL Server writes names in [square brackets] and has @@ system variables such as @@ROWCOUNT. PostgreSQL adds $$ dollar-quoted function bodies, ::type casts and JSON operators such as ->>. Choosing the right dialect lets the tool read these correctly; text inside quotes and function bodies is always left exactly as written.'] },
    { h: 'When the tool refuses', p: ['Formatting SQL means recognising every string, name and comment correctly. If the check finds that a result would differ from your SQL in anything but spacing, it shows a message and no result rather than risk a changed query. That can happen with unusual syntax or a dialect setting that does not match the SQL; try another dialect, or format the parts separately.'] },
  ],
  'excel-to-csv': [
    { h: 'What comes out for each kind of cell', p: ['Text is copied as written. Numbers are written the way a spreadsheet displays them, to 15 significant digits, without thousands separators or currency signs. Dates and times use ISO 8601 (2026-12-20 and 14:30:00), which every system can read without confusing day and month. TRUE and FALSE stay as words, and error cells keep their codes such as #DIV/0!. Merged cells give their value once, in the first cell of the merged area.'], list: ['Empty rows and columns before the data are kept, so cell positions match the sheet.', 'Hidden sheets are listed and marked, and can be converted too.', 'Chart sheets have no cells and are skipped.'] },
    { h: 'Opening the CSV again in Excel', p: ['Excel reads a CSV as the old Windows character set unless the file starts with a byte order mark (BOM), so accented letters and other alphabets turn into strange characters. Tick “Add a BOM” when the CSV is for Excel. Leave it off for databases, scripts and most other programs, which expect plain UTF-8.'] },
  ],
  'csv-to-excel': [
    { h: 'How values are turned into cells', p: ['With “Numbers and dates as Excel values” on, a plain number such as 149.50 or -3 becomes a number cell that can be summed and sorted, and an ISO date such as 2026-11-03 becomes a real date. Everything else is written exactly as text. Turn it off to keep every value as text.'], list: ['Leading zeros keep a value as text: 02134 stays 02134.', 'Whole numbers of 12 digits or more stay text, so they are not rounded or shown as 4.1E+15.', 'Numbers written with spaces, commas or currency signs stay text, because their meaning depends on the country.', 'Text that starts with = is written as text, not as a formula.'] },
    { h: 'Separators, quotes and encodings', p: ['The separator, comma, semicolon, tab or pipe, is detected from the first rows and shown, with the rows as read, so a wrong guess is visible before you download. Fields in double quotes may contain the separator, quotes written as two quotes, and line breaks. Files are read as UTF-8, with or without a BOM.'] },
  ],
  'compare-csv': [
    { h: 'Reading the results', p: ['Added rows are in the new file only, removed rows in the old file only, and changed rows are in both but differ in at least one column; for those, each changed value is shown old beside new. Unchanged rows are counted but not listed. Line numbers refer to the lines of each file, counting the header as line 1, so you can find a row in your own copy.'], list: ['The download has a change column (added, removed or changed) followed by every column; changed values read old → new.', 'New and missing columns are reported separately, so a column added to an export does not flag every row.', 'If the chosen ID column repeats a value, the tool says so: matching by it would be ambiguous.'] },
    { h: 'Exports that change order', p: ['Systems often export rows in a different order each time, so a line-by-line text comparison reports almost everything as changed. Matching by an ID avoids that: order does not matter, and only real changes are listed. Compare whole rows when there is no ID; copies are then counted, so a row that appears twice in the old file and once in the new one shows one removal.'] },
  ],
  'merge-csv': [
    { h: 'Combining exports safely', p: ['Monthly or regional exports often gain or lose a column over time, and pasting them together in a spreadsheet puts values under the wrong headings. Matching by header name keeps each value in its own column. Headers must be spelled the same way to match; “Email” and “email” are different columns, so rename one first if needed.'], list: ['Each file is read with its own separator.', 'A file with no header row can be merged by ticking nothing: rows are joined as they are.', 'Duplicate rows across files can be removed in the same step.'] },
  ],
  'remove-duplicate-rows': [
    { h: 'Choosing what counts as a duplicate', p: ['With every column ticked, only identical rows are copies. Unticking columns makes the test looser: with only email ticked, any two rows with the same email are copies, which is usually right for a mailing list. With first and last name ticked, people with the same name are merged even if their emails differ, so choose the column that really identifies a record.'] },
    { h: 'Which copy is kept', p: ['Keep the first copy to preserve the earliest entry, or the last copy when later rows are more up to date, as in an export that appends changes. The kept row is written exactly as it was, even when case and spaces were ignored for matching, and the rows stay in their original order.'] },
  ],
  'ocr-pdf': [
    { h: 'What OCR adds to the file', p: ['Each page without text of its own is drawn as a picture, read by the text reader, and given an invisible layer of the words it found, placed exactly over them. Find, select and copy then work in any PDF reader, and screen readers can read the page. Pages that already have text are left as they are, so a mixed document is handled correctly.'], list: ['Choose the language of the text: accents and letter shapes are read far better.', 'For the best results, scan at 300 dpi, straight, in good light.', 'Redacted pages are never read back, so blacked-out details stay gone.'] },
    { h: 'More than OCR', p: ['This is the PDF workspace, set up for scans: before downloading you can also put pages in order, turn sideways pages, sign, add bookmarks, or keep the file under a size limit for an upload portal.'] },
  ],
  'create-fillable-pdf': [
    { h: 'Kinds of fields', p: ['Text field for a single line such as a name; Paragraph for longer answers; Date for a date; Checkbox for yes or no; Dropdown for a choice from your own list, typed with commas between the choices. Each field has a name, which is what the filled-in answers are called when the form is collected; names are made unique automatically.'], list: ['Select a field to rename it, mark it required, or change its choices.', 'Drag to move a field; drag its corner to resize it.', 'The fields keep working after page numbers, a watermark, compression or a password are added.'] },
    { h: 'Filling the form', p: ['Anyone can fill the form in Adobe Reader, Preview, a browser or a phone PDF app, or here with Fill PDF form, which can also flatten the answers into the page when the form is final.'] },
  ],
  'pdf-workspace': [
    { h: 'One document, many steps', p: ['The workspace keeps a plan of your document rather than changing the file at every step: which pages from which files, in what order and turned how, what you added to each page, and how it should be finished. The page list on the left always shows the result as it stands. Undo and redo step through every change, including page moves and turns, and marks placed on a page turn with it.'], list: ['Pages from different files are tagged A, B, C in colour.', 'A duplicated page takes its marks with it.', 'Text, ticks, white-out, pictures, signatures and redactions can be moved, resized and removed until you download.', 'Pictures with a clear background (PNG logos and stamps) keep it; photos are saved as JPEG to keep the file small.'] },
    { h: 'Highlights, comments and links', p: ['Highlight, Underline and Strikeout fit themselves to the lines of text you drag across. They, notes and links are saved as real PDF comments, the kind Adobe Reader, Preview and browsers show in their comments list, so whoever receives the file can see, reply to or remove them. A link can go to a web address, an email address or another page of the document: type “page 3” for a page.'], list: ['On a scanned page there is no text to fit to, so the highlight covers the area you drag.', 'Pen, lines, arrows and circles are drawn into the page itself, like text and ticks.', 'Document properties (title, author, subject) are in Finish; the title is what PDF readers show in their title bar.'] },
    { h: 'Headers, Bates numbers, bookmarks and OCR', p: ['In Finish, a header or footer adds a line of text to every page, such as “Exhibit A” or “Confidential – page {n} of {total}”: {n} becomes the page number and {total} the page count. Bates numbers give every page a unique number with a prefix, such as DOC000001, as legal and audit documents need. Bookmarks list the parts of a long document in the reader’s side panel; One for each file adds one at the start of each file. Make scanned pages searchable reads the text on pages that are only pictures and adds it as an invisible layer.'] },
    { h: 'New form fields', p: ['Under Form in Edit, drag where an answer goes to add a fillable text field, paragraph, date, checkbox or dropdown. They are standard PDF form fields that anyone can fill in a PDF reader.'] },
    { h: 'Keeping your work', p: ['Tick Keep my work in this browser, and the workspace saves your files and changes in this browser’s own storage on this device as you go, so a closed tab or a restart does not lose them; next time it offers to continue. Nothing is sent anywhere. Your signature and password are never saved. Clear saved work, or unticking the box, removes it. Do not use it on a shared computer.'] },
    { h: 'Forms and blank pages', p: ['When a PDF has form fields, they appear on its pages in Edit, with any answers already in it, ready to fill in. When you download, the answers become part of the page (the form is flattened), since a form cannot survive being combined with other files; to keep a form fillable, use Fill PDF form instead. A blank page, the size of the selected page, can go anywhere, for example between sections or for notes, and Insert PDFs puts another file’s pages after the selected page rather than at the end.'] },
    { h: 'Tasks to start from', p: ['Application package sets the finish for upload portals: page numbers as “Page 1 of 9” at the bottom right, and the file kept under 2 MB at the best picture quality that fits. Sign a document opens the signature maker; Share a statement safely opens redaction. Each only sets the workspace up; everything can be changed afterwards.'] },
    { h: 'When to use a single tool instead', p: ['For one quick job, such as compressing a file to an exact size and comparing the result, or filling in a form that must stay fillable, the single-purpose tools show more detail and options. The workspace is for documents that need several things done before they are sent.'] },
  ],
  'compress-pdf-to-200kb': [
    { h: 'How the target is reached', p: ['The tool tries its strongest setting first to see whether 200 KB is reachable, then searches for the gentlest setting that still fits, recompressing pictures inside the PDF as little as possible. If the limit cannot be met, it tells you, and you can download the smallest version it produced to see how close it came.'] },
    { h: 'Making a small, readable certificate', p: ['Crop the scan to the paper edges, scan or photograph in good light so the background is white rather than grey, and prefer greyscale. A one-page certificate prepared this way fits comfortably under 200 KB while staying sharp enough to read every word. Photos of documents taken at an angle compress worse than flat scans.'], list: ['Text in digital PDFs is untouched and always stays sharp.', 'For JPG uploads, use Compress image to 100 KB instead.', 'Your certificates stay in your browser.'] },
  ],
  'image-to-text': [
    { h: 'Getting the best results', p: ['OCR works best on clear, flat, evenly lit pictures where the text is at least as large as normal print. A screenshot is ideal. For a photo, hold the phone straight above the page, fill the frame with the text, and avoid shadows and glare. Small screenshots are enlarged automatically before reading, which helps with tiny interface text.'], list: ['Choose the language of the text: accents, ligatures and letter shapes are recognised far better.', 'For a page mixing two languages, such as English and French, choose both.', 'Text in columns is read column by column; check the order of mixed layouts.', 'Low contrast (grey on grey) and decorative fonts reduce accuracy.'] },
    { h: 'What OCR can and cannot do', p: ['The reader recognises printed letters and numbers, line by line, and keeps line breaks. It does not keep fonts, colours or tables, and it does not understand the meaning of the text, so check numbers, names and email addresses before you use them. Handwriting, very stylised logos and text on curved or crumpled surfaces are mostly not recognised.'] },
    { h: 'Private by design', p: ['Online OCR services upload your picture to their servers, where it may be stored, logged or used to train systems. Here, the Tesseract engine runs as WebAssembly inside a sandboxed frame that is blocked from making any network request, so pictures of passports, statements, prescriptions and contracts never leave your device. The engine and language files come from this site and are cached by your browser after the first use.'] },
  ],
  'edit-pdf': [
    { h: 'What you can add', list: ['Text: click where it should start and type. Press Enter for a new line. Choose size, colour and bold.', 'Ticks and crosses: for check boxes on forms without fillable fields.', 'White-out: a white box that covers whatever is under it; type on top to correct a detail.', 'Box: an outline to draw attention to a section.', 'Today’s date: placed as text you can move.'], p: ['Each addition can be moved, resized and removed, and Undo steps back through changes.'] },
    { h: 'Filling a form that has no fields', p: ['Many forms are scans or printed layouts with lines to write on. Zoom out to see the whole page, click just above each line and type. Use 10 or 11 point text for most forms, which matches typed forms, and ticks for check boxes. If the PDF has real fields, Fill PDF form is quicker and keeps the answers in the fields. To sign, use Sign PDF on the result.'] },
    { h: 'How the result is built', p: ['Your additions are written into the page as real PDF text in Helvetica and as vector shapes, on top of the existing content. Nothing of the original is removed or re-rendered, so the file stays sharp, small and searchable, and other PDF features such as links and bookmarks keep working.'] },
  ],
  'fill-pdf-form': [
    { h: 'The kinds of fields', list: ['Text fields: single line, multi-line, and boxes with one character per cell, such as postal codes and ID numbers.', 'Check boxes: ticked or not.', 'Radio buttons: one choice from a group.', 'Drop-down and list boxes: pick an option.', 'Signature fields: shown but not filled; use Sign PDF to add a signature picture.'], p: ['Read-only fields are shown but cannot be changed, as the form’s author intended.'] },
    { h: 'Editable or flattened', p: ['An editable copy keeps the fields, so you or the recipient can change answers later, and it is what most online portals expect. A flattened copy turns the answers into ordinary page content: it looks the same everywhere, cannot be accidentally cleared, and is sometimes required for printing or signing. Flattening is permanent, so keep the editable copy too.'] },
    { h: 'Forms that do not work', p: ['XFA forms, an old Adobe format used by some government agencies, only work in Adobe Reader. Forms with calculations or scripts (totals that add themselves up) are filled with your values, but their scripts do not run here, so type totals yourself. Password-protected forms must be unlocked first with the password you were given.'] },
  ],
  'redact-pdf': [
    { h: 'Why black boxes are not enough', p: ['Many leaks happen because someone drew black rectangles over text in a PDF editor or covered it with a highlight. The text is still there underneath: anyone can select and copy it, or remove the boxes. Proper redaction removes the content itself. This tool does that by replacing each marked page with a flattened picture of it, then deleting everything the page used to contain, and finally checking that no text remains on those pages.'] },
    { h: 'What to look for before sending', p: ['Go through the document with the recipient in mind and hide anything they do not need, such as:'], list: ['Account, card, transit and branch numbers on statements and cheques.', 'Social Insurance Number, health card, driver’s licence and passport numbers.', 'Dates of birth, home addresses, phone numbers and email addresses.', 'Balances, salaries and transactions that are not needed.', 'Names of other people, such as family members or other customers.', 'Signatures, which can be copied.'] },
    { h: 'Tips', p: ['Use Find and mark for anything that appears more than once, then page through the whole document. Marks are slightly larger than the words to cover descenders and accents. If only some pages matter, delete the rest with Delete PDF pages first. Redaction cannot be undone in the downloaded file, so keep your original somewhere safe.'] },
  ],
  'pdf-to-text': [
    { h: 'Paragraphs or lines', p: ['PDFs store text as positioned lines, not paragraphs, which is why copying from a viewer gives broken sentences. Joined paragraphs rebuild running text: lines are joined with spaces, words hyphenated at line ends are rejoined, and blank lines separate paragraphs. Keep lines is better for lists, addresses, poems, code and anything where line breaks matter.'] },
    { h: 'Using the text with AI assistants and translators', p: ['Plain text is the most reliable way to give a document to an AI assistant, a translator or a word counter: there is no layout to confuse it, and you can remove the parts you do not want to share before pasting. Page markers help you and the assistant refer to the original pages. The word count shown helps you stay within limits.'] },
    { h: 'Layout limits', p: ['Multi-column layouts are read row by row across the page when columns line up, which can interleave them; switch to lines and copy the column you need. Text drawn as curves (some logos and headlines) is not text and does not appear. Hidden text, such as an OCR layer under a scan, is included, since it is real text in the file.'] },
  ],
  'extract-images-from-pdf': [
    { h: 'What counts as a picture', p: ['A PDF page can contain photos and scans (pictures), and also text and drawings made of lines and shapes. Only the pictures are extracted. Logos are sometimes pictures and sometimes drawings. A scanned document is one large picture per page, so extracting gives you each page as an image at its scanned resolution, often sharper than converting the page.'] },
    { h: 'Formats you get', p: ['Each picture keeps the format it has inside the PDF where possible:'], list: ['JPEG pictures are saved as .jpg exactly as stored, byte for byte.', 'JPEG 2000 pictures are saved as .jp2; open them with an image app that supports the format.', 'Everything else is decoded and saved as .png, with transparency kept.', 'Fax-style black-and-white scans (CCITT, JBIG2) are counted but not exported.'] },
    { h: 'Rights and reuse', p: ['Pictures in a PDF usually belong to whoever made the document or licensed them. Extracting your own documents’ photos, or images you have permission to use, is fine; check before reusing pictures from brochures, catalogues and reports in your own work.'] },
  ],
  'percentage-calculator': [
    { h: 'Which calculation do I need?', p: ['Most everyday percentage questions are one of five kinds, and each line of the calculator answers one of them.'], list: [
      'A part of a total: a 15% tip on a $80 bill, 13% HST on a price, 20% off. Use “What is __% of __?”.',
      'A share of a whole: 30 correct answers out of 120, or how much of a budget is spent. Use “__ is what % of __?”.',
      'Growth or decline: last year’s and this year’s price, salary or visitors. Use “From __ to __”.',
      'A new value after a change: a price after a 13% tax, a salary after a 3% raise. Use “Increase __ by __%”.',
      'A sale price or a reduced figure: 25% off $80. Use “Decrease __ by __%”.',
    ] },
    { h: 'Working backwards from a total', p: ['To find a price before tax or a discount, divide instead of subtracting a percentage. If $113 includes 13% tax, the price before tax is 113 ÷ 1.13 = $100, not 113 minus 13% of 113 ($98.31). In the same way, an item that costs $60 after 25% off was $60 ÷ 0.75 = $80. You can check the answer with the Increase or Decrease line.'] },
    { h: 'Rounding and exact decimals', p: ['Results are shown to 12 significant digits with trailing zeros removed, so 0.1 + 0.2 shows as 0.3 rather than a long row of 9s. Round money to cents only at the end of a calculation, not at each step, to avoid small differences that add up.'] },
  ],
  'percentage-change-calculator': [
    { h: 'Increase, decrease and the base value', p: ['Percentage change always uses the starting value as the base. That is why the change from 80 to 100 (+25%) is not the same size as the change from 100 to 80 (−20%). When comparing two things that have no natural “before”, such as two prices in different shops, say which one you are measuring from, or use the percentage difference instead: the gap divided by the average of the two.'] },
    { h: 'Percentage points', p: ['When the values are themselves percentages, such as interest rates, unemployment or vote shares, describe the simple gap in percentage points. A rate going from 4% to 5% rose by 1 percentage point, which is a 25% increase relative to where it started. Both are correct; they answer different questions, and mixing them up makes changes sound much larger or smaller than they are.'] },
    { h: 'Several changes in a row', p: ['Changes multiply rather than add. A 10% rise followed by another 10% rise is a 21% rise in total (1.1 × 1.1 = 1.21), and a 50% fall needs a 100% rise to recover. To combine changes, multiply 1 plus each change and subtract 1 at the end.'] },
  ],
  'age-calculator': [
    { h: 'How ages are counted', p: ['An age is counted in completed years, then completed months, then days. The calculator moves forward from the birth date one calendar month at a time, so a month can be 28, 29, 30 or 31 days long depending on which months are crossed. The totals in months, weeks, days and hours count every day between the two dates exactly, including leap days.'] },
    { h: 'Ages for forms and cut-off dates', p: ['School entry, sports age groups, pensions, licences and benefits often ask for your age on a specific date, such as 31 December or the first day of a program, rather than today. Set “Age on” to that date. A person turns a year older on their birthday itself, so someone born on 1 September 2020 is 6 on 1 September 2026.'], list: [
      'Babies: total weeks and days are given for the first months, when ages are usually counted in weeks.',
      'Leap-day birthdays: counted on 28 February in other years here; check the rule that applies to your form.',
      'Historical dates: the Gregorian calendar is used for all dates, as most modern records do.',
    ] },
  ],
  'date-difference-calculator': [
    { h: 'Counting days the right way for the job', p: ['Countdowns and interest periods normally count the days from one date to the next, without the end day: from 1 March to 2 March is 1 day. Stays, rentals, leave and event durations often count both days: a conference from 1 to 3 March runs 3 days. The checkbox switches between these, and every figure on the page follows it.'] },
    { h: 'Business days and deadlines', p: ['Notice periods, payment terms and delivery estimates are often set in business days. The calculator counts Monday to Friday and skips weekends, both when counting between two dates and when adding business days to a date: 1 business day after a Friday is the following Monday. Public holidays are not removed because they differ between countries, provinces and employers, so subtract any that fall in the range.'] },
    { h: 'Adding months and years', p: ['Months and years are added on the calendar, not as a fixed number of days. Adding 1 month to 15 January gives 15 February. When the day does not exist in the target month, the last day of that month is used, so 31 January plus 1 month is 28 February, or the 29th in a leap year. Years, months, weeks and days are applied in that order.'] },
  ],
  'unit-converter': [
    { h: 'Exact definitions behind the numbers', p: ['Imperial and US units are defined in terms of metric ones, so the main factors are exact rather than measured.'], list: [
      '1 inch = 2.54 cm exactly, so 1 foot = 30.48 cm and 1 mile = 1.609344 km.',
      '1 pound = 0.45359237 kg exactly, and 1 ounce = 1/16 pound.',
      '1 US gallon = 231 cubic inches = 3.785411784 L; 1 imperial gallon = 4.54609 L.',
      '°F = °C × 9/5 + 32, and K = °C + 273.15.',
      '1 calorie (thermochemical) = 4.184 J; a food Calorie is 1 kcal.',
    ] },
    { h: 'Cooking conversions', p: ['Recipes from the US use US cups (236.6 mL), tablespoons (14.8 mL) and teaspoons (4.9 mL); Canadian, Australian and many UK recipes use a 250 mL cup and 15 mL and 5 mL spoons. The difference is small for a teaspoon but about 6% for a cup, which matters in baking. Converting cups of flour or sugar to grams depends on the ingredient’s density, so weigh dry ingredients when a recipe gives grams.'] },
    { h: 'Data sizes: GB or GiB', p: ['Storage makers and network speeds use decimal units: 1 GB = 1,000,000,000 bytes and 1 Gb (gigabit) = 125 MB. Windows and some apps report sizes in binary units of 1024, labelled GB but really GiB. That is why a 1 TB drive appears as about 931 GB. Internet speeds are in megabits per second; divide by 8 for megabytes per second.'] },
  ],
  'kg-to-lbs': [
    { h: 'Common weights', p: ['Some useful reference points, rounded to two decimals:'], list: [
      '1 kg = 2.20 lb; 5 kg = 11.02 lb; 10 kg = 22.05 lb.',
      '23 kg, a common checked-bag limit, = 50.71 lb; 32 kg = 70.55 lb.',
      '50 kg = 110.23 lb; 70 kg = 154.32 lb; 100 kg = 220.46 lb.',
      '1 lb = 0.4536 kg; 150 lb = 68.04 kg; 200 lb = 90.72 kg.',
    ] },
    { h: 'Weight in stones and pounds', p: ['In the UK and Ireland body weight is often given in stones and pounds. One stone is 14 pounds. To convert kilograms, find the pounds first, then divide by 14: 70 kg is 154.3 lb, which is 11 stone and 0.3 pounds. The table under the result shows stones directly.'] },
    { h: 'Luggage, gym and shipping', p: ['Airline baggage limits are set in kilograms in most of the world and in pounds in North America, often as 23 kg or 50 lb for a checked bag; the two are close but not equal, so a 23 kg bag is 0.7 lb over a 50 lb limit. Gym plates and dumbbells come in both systems too: a 20 kg Olympic bar is 44.1 lb, while a 45 lb bar is 20.4 kg. Couriers usually round up to the next whole kilogram or pound when they price a parcel.'] },
    { h: 'Mass and weight', p: ['Strictly, kilograms and pounds measure mass, while weight is a force; on Earth they correspond one to one, so scales, luggage limits and recipes use them interchangeably. Ounces here are the everyday avoirdupois ounce, 28.35 g, not the troy ounce of 31.1 g used for gold and silver.'] },
  ],
  'time-zone-converter': [
    { h: 'Daylight saving time around the world', p: ['Most of Canada, the US and Europe move their clocks forward in spring and back in autumn, but not on the same dates: North America changes on the second Sunday of March and the first Sunday of November, Europe on the last Sundays of March and October. For a few weeks each year the gap between Toronto and London is 4 hours instead of 5. Saskatchewan, most of Arizona, India, China and Japan do not change their clocks. The converter applies the rules for the date you pick.'] },
    { h: 'Planning a meeting across time zones', p: ['The planner shows every hour of the chosen day in the first time zone, with the local hour in each other place underneath. Dark green hours fall between 9 am and 5 pm locally; light green hours are between 7 am and 10 pm, when people are at least awake. Click an hour to set the time and see the details for each city. Between North America and India there is rarely an hour that is within working hours everywhere, so early morning in North America, evening in India, is the usual compromise.'] },
    { h: 'Time zone names and offsets', p: ['Time zones are identified by a region and a large city, such as America/Toronto, Europe/London or Asia/Kolkata, as used by computers worldwide. Each card shows the offset from Coordinated Universal Time (UTC) and the short name your browser uses, such as EST or GMT+5:30. Short names are ambiguous (CST means different things in different countries), so offsets are the safer way to state a time in an email.'] },
  ],
  'mortgage-calculator': [
    { h: 'How Canadian mortgage interest works', p: ['Under the Interest Act, a Canadian fixed-rate mortgage rate must be expressed as a rate compounded no more often than semi-annually. The calculator converts the posted rate to a rate per payment: for monthly payments it is (1 + rate ÷ 2)^(1/6) − 1, so 5% a year becomes about 0.4124% a month and an effective annual rate of 5.0625%. Each payment first pays the interest on the balance, and the rest reduces the balance, which is why early payments are mostly interest.'] },
    { h: 'Down payment and mortgage loan insurance', p: ['These are the published CMHC rules for insured mortgages; insurers such as Sagen and Canada Guaranty follow the same thresholds. They change from time to time, so check with your lender.'], list: [
      'Minimum down payment: 5% of the first $500,000 of the price and 10% of the part above $500,000. At $1.5 million and above, 20% is required and insurance is not available.',
      'With less than 20% down, the premium is a percentage of the loan: 4.00% with 5% to 9.99% down, 3.10% with 10% to 14.99% down, and 2.80% with 15% to 19.99% down. Lower rates apply to larger down payments on optional insurance.',
      'The premium is added to the mortgage and repaid with it. Ontario, Quebec and Saskatchewan charge provincial sales tax on the premium, payable at closing and not added to the loan.',
      'Insured mortgages are limited to a 25-year amortization, or 30 years for first-time buyers and newly built homes.',
    ] },
    { h: 'Term, renewal and prepayments', p: ['The amortization is the time to pay off the whole mortgage; the term, usually 5 years, is how long the rate is fixed. At the end of the term you renew at the rates of the day on the balance still owed, which the calculator shows. Most lenders allow prepayments each year, often 10% to 20% of the original amount, and payments can usually be raised. The extra-payment box shows how quickly small additions shorten the amortization.'] },
  ],
  'loan-calculator': [
    { h: 'What affects the payment', p: ['Three numbers set the payment: the amount, the interest rate and the length. A longer loan lowers each payment but raises the total interest, often by a lot: $30,000 at 7% costs about $5,640 in interest over 5 years and about $8,030 over 7 years. Compare loans by the total of all payments as well as the monthly amount.'] },
    { h: 'Paying a loan off sooner', p: ['Any amount above the required payment goes straight to the balance, so interest is charged on less from then on. Small regular extra payments have a large effect over several years; the calculator shows the new payoff time and total interest as you type an extra amount. Check that your loan allows prepayment without a penalty; most personal and car loans in Canada do, while some fixed-rate mortgages limit it.'] },
    { h: 'Limits of the estimate', p: ['The calculation assumes a fixed rate, payments on time and interest compounded with each payment, which is how most car and personal loans work. Lenders may round payments differently, charge fees, or calculate interest daily, which can change the figures by a few dollars. Lines of credit and credit cards have variable rates and minimum payments, so treat the result as a plan rather than a quote.'] },
  ],
  'income-tax-calculator': [
    { h: 'The 2026 federal brackets', p: ['Federal tax for 2026 is charged at 14% on the first $58,523 of taxable income, 20.5% up to $117,045, 26% up to $181,440, 29% up to $258,482 and 33% above that. The basic personal amount of $16,452 is a credit at 14%, so the first $16,452 is in effect tax-free; it shrinks gradually to $14,829 for net incomes between $181,440 and $258,482. Employees also get the Canada employment amount of up to $1,501. Provincial and territorial tax is worked out the same way with each province’s own brackets and basic personal amount, then added.'] },
    { h: 'CPP and EI in 2026', list: [
      'CPP: 5.95% of earnings between $3,500 and $74,600, up to $4,230.45. The base part (4.95 of the 5.95 points) earns a tax credit; the enhanced part is deducted from income.',
      'Second additional CPP (CPP2): 4% of earnings between $74,600 and $85,000, up to $416, also deducted from income.',
      'EI: 1.63% of insurable earnings up to $68,900, up to $1,123.07, with a tax credit for the premiums.',
    ], p: ['Once you reach the maximums, usually in the autumn for higher earners, your paycheques get larger for the rest of the year.'] },
    { h: 'Where the figures come from', p: ['Brackets and rates are from the Canada Revenue Agency’s 2026 tax rates page. Personal amounts, the Ontario surtax, health premium and tax reduction, the British Columbia tax reduction and CPP and EI rates are from CRA’s T4127 Payroll Deductions Formulas (January and July 2026 editions). Where a province changed its figures during 2026, the full-year amount is used: British Columbia’s lowest rate of 5.6% and $690 tax reduction, Newfoundland and Labrador’s $13,094 basic amount and Prince Edward Island’s 20% bracket over $200,000.'] },
  ],
  'ontario-income-tax-calculator': [
    { h: 'Ontario’s 2026 tax brackets', p: ['Ontario charges 5.05% on the first $53,891 of taxable income, 9.15% up to $107,785, 11.16% up to $150,000, 12.16% up to $220,000 and 13.16% above that. The Ontario basic personal amount for 2026 is $12,989, a credit at 5.05%, and CPP and EI contributions earn credits at the same rate. These come on top of federal tax, which starts at 14%.'] },
    { h: 'Three Ontario extras', list: [
      'Ontario Health Premium: $0 below $20,000 of taxable income, rising in steps to $300, $450, $600, $750 and a maximum of $900 above about $200,600.',
      'Ontario surtax: 20% of basic Ontario tax above $5,818, plus 36% of basic Ontario tax above $7,446.',
      'Ontario tax reduction: for lower incomes, up to twice the $300 basic reduction, less the Ontario tax, so many people with low incomes pay no Ontario tax at all.',
    ], p: ['The calculator lists each one that applies to you under Ontario tax.'] },
    { h: 'Combined marginal rates in Ontario', p: ['Adding federal and Ontario rates, surtax included, the combined marginal rate on employment income runs from 19.05% in the lowest brackets to 29.65% in the middle brackets, 43.41% above $117,045 and 53.53% above $258,482. The marginal rate shown by the calculator also reflects credits, the health premium steps and CPP and EI, so it can differ slightly from these headline numbers.'] },
  ],
  'take-home-pay-calculator': [
    { h: 'From gross pay to net pay', p: ['Your employer takes four deductions from every cheque by law: federal income tax, provincial or territorial income tax, CPP contributions and EI premiums. Other deductions, such as a workplace pension, group benefits, union dues or a parking charge, depend on your job and are not included here. To compare two offers fairly, add the value of benefits and pension contributions your employer pays on top of salary.'] },
    { h: 'Pay periods', list: [
      'Weekly: 52 cheques a year.',
      'Every two weeks (bi-weekly): 26 cheques, so two months a year have three paydays.',
      'Twice a month (semi-monthly): 24 cheques, usually on the 15th and the last day.',
      'Monthly: 12 cheques.',
    ], p: ['The calculator shows the bi-weekly figure; divide the yearly take-home pay by 24 for semi-monthly pay.'] },
    { h: 'Overtime, bonuses and second jobs', p: ['Overtime and bonuses are taxed as ordinary employment income; they only seem to be taxed more because payroll withholds tax as if the extra pay came every period. The difference comes back when you file. With two jobs, each employer withholds as if it were your only job, so you may owe tax in April; add both incomes here to see the year’s total.'] },
  ],
  'sales-tax-calculator': [
    { h: 'Sales tax by province in 2026', list: [
      'GST only (5%): Alberta, Northwest Territories, Nunavut and Yukon.',
      'HST: Ontario 13%, Nova Scotia 14% (since April 1, 2025), New Brunswick, Newfoundland and Labrador and Prince Edward Island 15%.',
      'GST plus provincial tax: British Columbia 5% + 7% PST, Manitoba 5% + 7% RST, Saskatchewan 5% + 6% PST, Quebec 5% + 9.975% QST.',
    ], p: ['The GST and HST are administered by the Canada Revenue Agency. PST in British Columbia, Manitoba and Saskatchewan and QST in Quebec are set and collected by those provinces, with their own lists of exempt items.'] },
    { h: 'Rounding and receipts', p: ['Each tax is rounded to the nearest cent separately, as point-of-sale systems do, so the combined total can differ by a cent from multiplying by the combined rate. When taking tax out of a total, the price before tax is rounded first and the taxes are worked out from it, with any cent left over put in the last tax so the parts always add up to the total.'] },
    { h: 'For small businesses', p: ['You must register for the GST/HST once taxable sales pass $30,000 in a calendar quarter or over the last four quarters. After that you charge GST or HST on taxable sales and remit it, less the input tax credits for GST/HST you paid on business purchases. Provincial sales tax registration rules are separate in each of the four provinces that charge it.'] },
  ],
  'hst-calculator': [
    { h: 'Ontario HST in one line', p: ['HST in Ontario is 13% of the price before tax: 5% federal and 8% provincial, charged together as one tax on most goods and services. A $100 purchase costs $113. To find the tax inside a total, divide by 1.13 and subtract: $113 ÷ 1.13 = $100, so $13 of it is HST. A quick check: the tax is about 11.5% of a tax-included total.'] },
    { h: 'Things with no HST, or only the federal part', list: [
      'Basic groceries, prescription drugs, medical devices and most residential rent are zero-rated or exempt.',
      'Ontario rebates its 8% portion on items such as books, children’s clothing and footwear, children’s car seats, diapers and feminine hygiene products, so they carry only 5%.',
      'Restaurant meals of $4.00 or less get the 8% Ontario portion rebated at the till.',
    ], p: ['When in doubt, check the item with the Canada Revenue Agency or Ontario’s point-of-sale rebate list.'] },
    { h: 'HST in the Atlantic provinces', p: ['New Brunswick, Newfoundland and Labrador and Prince Edward Island charge 15% HST, and Nova Scotia 14% since April 1, 2025. Choose the province in the calculator to use those rates; the add and remove modes work the same way.'] },
  ],
  'compound-interest-calculator': [
    { h: 'The formula', p: ['A single deposit grows as A = P × (1 + r/n)^(n × t), where P is the deposit, r the yearly rate, n the number of compounding periods a year and t the number of years. $10,000 at 6% compounded monthly for 10 years becomes $10,000 × 1.005^120 = $18,193.97. Regular deposits are added period by period, each one growing for the time left. When deposits are more or less frequent than compounding, the calculator uses the equivalent rate per deposit period, so the result matches the stated compounding.'] },
    { h: 'Rules of thumb', list: [
      'Rule of 72: divide 72 by the yearly rate to estimate how many years money takes to double; at 6%, about 12 years.',
      'Starting early beats saving more later: $200 a month for 30 years at 6% grows to about $200,900, while $400 a month for 15 years grows to about $116,300.',
      'Fees compound too: a 2% yearly fee on a 6% return cuts 30-year growth by roughly 40%.',
    ], p: [] },
    { h: 'Inflation and real returns', p: ['A balance in 20 years will buy less than the same number of dollars today. Enter an expected inflation rate, such as the Bank of Canada’s 2% target, to see the final balance in today’s dollars. Saving at a rate below inflation loses purchasing power even though the balance grows.'] },
  ],
  'tfsa-calculator': [
    { h: 'TFSA dollar limits by year', p: ['The yearly limits set by the Canada Revenue Agency are: $5,000 for 2009 to 2012; $5,500 for 2013 and 2014; $10,000 for 2015; $5,500 for 2016 to 2018; $6,000 for 2019 to 2022; $6,500 for 2023; $7,000 for 2024 to 2026; and $7,500 for 2027. Someone who was 18 or older and resident in Canada in 2009, and has never contributed, has $109,000 of room in 2026.'] },
    { h: 'Withdrawals and re-contributing', p: ['Money you take out of a TFSA is added back to your room on January 1 of the following year, not straight away. Putting it back in the same year counts as a new contribution and can push you over your limit if you have no other room. Transfers directly between two of your TFSAs at financial institutions do not count as withdrawals.'] },
    { h: 'TFSA or RRSP?', p: ['Both shelter growth from tax. An RRSP gives a deduction now and is taxed on withdrawal, so it suits years when your tax rate is high and you expect a lower one in retirement. A TFSA gives no deduction but withdrawals are tax-free and do not affect income-tested benefits, which suits lower incomes, shorter goals and flexible savings. Many people use both.'] },
  ],
  'rrsp-calculator': [
    { h: 'Why the saving depends on your income', p: ['An RRSP contribution is deducted from income, so it saves tax at your marginal rate. In Ontario in 2026, a contribution saves about 29.65% for someone earning $80,000 but about 43% for someone earning $130,000, and less than 20% for someone earning $30,000. If your income is low this year and will be higher later, you can contribute now and claim the deduction in a later year.'] },
    { h: 'RRSP limits', list: [
      '2026 RRSP dollar limit: $33,810 (18% of 2025 earned income up to this amount).',
      '2027 RRSP dollar limit: $35,390.',
      'Unused room carries forward without limit.',
      'Over-contributions above a $2,000 cushion are taxed at 1% a month.',
    ], p: ['Your exact limit, after any pension adjustment, is on your notice of assessment and in your CRA account.'] },
    { h: 'Taking money out', p: ['Withdrawals are added to your income and taxed in the year you take them, and the bank withholds tax at the time. Two programs allow tax-free withdrawals that you repay: the Home Buyers’ Plan, up to $60,000 toward a first home, and the Lifelong Learning Plan, for full-time education. By the end of the year you turn 71, an RRSP must be converted to a RRIF or an annuity.'] },
  ],
  'bmi-calculator': [
    { h: 'BMI categories (Health Canada)', list: [
      'Under 18.5: underweight, increased health risk.',
      '18.5 to 24.9: normal weight, least health risk.',
      '25.0 to 29.9: overweight, increased health risk.',
      '30.0 to 34.9: obese class I, high risk; 35.0 to 39.9: obese class II, very high risk; 40 and over: obese class III, extremely high risk.',
    ], p: ['For people 65 and over, the normal range may start slightly above 18.5 and extend into the overweight range.'] },
    { h: 'Waist circumference', p: ['Health Canada pairs BMI with waist size, because fat around the abdomen carries more risk. A waist of 102 cm (40 in) or more for men, or 88 cm (35 in) or more for women, indicates increased risk of health problems such as type 2 diabetes and heart disease. Waist size adds most when BMI is between 18.5 and 34.9.'] },
    { h: 'Converting units', p: ['One inch is 2.54 cm and one pound is 0.45359237 kg. 5 feet 9 inches is 69 inches, or 175.3 cm; 154 pounds is 69.9 kg. Switching units in the calculator converts the numbers you typed, so you can enter them one way and read them the other.'] },
  ],
  'tip-calculator': [
    { h: 'Tipping norms in Canada', list: [
      'Sit-down restaurants: 15% for standard service, 18% to 20% for very good service.',
      'Bars: about $1 to $2 a drink, or 15% to 20% of a tab.',
      'Food delivery, taxis and ride-hailing: 10% to 15%.',
      'Hairdressers and spas: 15% to 20%.',
      'Takeout and counter service: optional.',
    ], p: ['Tipping on the amount before tax is common and accepted; payment terminals often suggest percentages of the total including tax, which is higher.'] },
    { h: 'Splitting the bill', p: ['Divide the total including tip by the number of people. To avoid coins and odd amounts, tick round up: each share becomes a whole number of dollars, and the extra goes to the server as additional tip. For a shared bill where people ordered very different amounts, it is fairer to work out each person’s subtotal first and apply the same tip percentage to each.'] },
    { h: 'Quick mental maths', p: ['To find 15%, take 10% (move the decimal point one place left) and add half of it: on $84, 10% is $8.40 and half is $4.20, so 15% is $12.60. For 20%, double the 10%. The calculator does this exactly, including odd percentages such as 18%.'] },
  ],
  'discount-calculator': [
    { h: 'Percent off, step by step', p: ['A discount of d% leaves (100 − d)% of the price. 25% off $80 is $80 × 0.75 = $60. A second discount works on what is left: 10% off $60 is $60 × 0.90 = $54. Multiply the two remaining shares to find the combined discount: 0.75 × 0.90 = 0.675, so you pay 67.5% of the original, a total discount of 32.5%.'] },
    { h: 'Spotting a good deal', list: [
      '“Up to 70% off” usually applies to a few items; check the actual tag.',
      'Compare the price per unit (per 100 g, per litre, per sheet) rather than the discount.',
      '“Buy one, get one 50% off” is 25% off each item if you buy two.',
      'A discount on an inflated “regular price” saves less than it says.',
    ], p: [] },
    { h: 'Sales tax on sale items', p: ['In Canada, GST, HST and PST are charged on the price after a store discount. Choose your province to see the price you will actually pay. The tax rates come from the Canada Revenue Agency’s GST/HST table; provinces that charge PST may exempt some items, such as children’s clothing.'] },
  ],
  'case-converter': [
    { h: 'Which case to use where', p: ['Different kinds of writing have their own conventions, and mixing them makes a document look careless. These are the usual choices:'], list: ['Title Case: headlines, book and article titles, headings in English-language publications.', 'Sentence case: most website headings, buttons, menus and email subject lines, and any text typed with Caps Lock left on.', 'UPPER CASE: short labels and warnings; long passages in capitals are hard to read.', 'camelCase and PascalCase: names of variables and classes in JavaScript, Java, C# and Swift.', 'snake_case and CONSTANT_CASE: Python, Ruby and database column names, and constants in most languages.', 'kebab-case: web addresses, CSS class names and file names.'] },
    { h: 'How names in code are split into words', p: ['For the programming cases, the converter first finds the words. It splits at spaces, hyphens, underscores, dots and other punctuation, and where the case changes inside a word: userAccountId becomes user, Account, Id, and HTTPServer becomes HTTP and Server, because a run of capitals followed by a capitalised word marks a boundary. Digits stay with the word before them, so version2 stays one word. Each line is converted on its own and keeps its indentation, so you can paste a list of column names or a block of identifiers and convert them all at once.'] },
    { h: 'Sentence case and the word “I”', p: ['Sentence case lowers every letter, then capitalises the first letter of the text and of each new sentence after a full stop, question mark or exclamation mark followed by a space, and at the start of each line. The pronoun I is put back in capitals, including in I’m and I’ll. Proper nouns such as names of people and places cannot be recognised automatically, so check those and capitalise them by hand afterwards.'] },
  ],
  'sort-lines': [
    { h: 'The sort orders', p: ['Each order treats your lines differently, so pick the one that matches the list:'], list: ['A to Z and Z to A: alphabetical, with numbers in counting order and accents set aside, as in a printed index.', 'By number: by the first number in each line, low to high or high to low, so prices, sizes and scores sort by value.', 'Shortest first and longest first: by the number of characters, useful for finding very short or very long entries.', 'Reverse: the same lines in the opposite order, without sorting.', 'Shuffle: a random order, different every time.'] },
    { h: 'Cleaning a list while sorting', p: ['Lists copied from spreadsheets, emails and web pages often carry stray spaces, blank lines and repeats. Trim spaces removes spaces and tabs at the start and end of each line, so “ Toronto” and “Toronto” sort together. Remove empty lines drops blank lines, which would otherwise all sort to the top. Remove duplicates keeps the first copy of each line, comparing without case when Ignore case is ticked. The message under the result says how many lines were removed, so nothing disappears without notice.'] },
    { h: 'Why accents sort with their letter', p: ['A plain computer sort compares character codes, which puts every accented letter after Z, so Éric would follow Zoe. This tool compares letters without their accents first, the way dictionaries and phone books do for French, Spanish, German and other European languages, and uses the exact text only to break ties. That keeps lists of names and places in the order a reader expects.'] },
  ],
  'alphabetize-list': [
    { h: 'Alphabetical order, the way people expect', p: ['Sorting a list properly takes a few rules that simple tools skip. Capital and small letters are treated alike, so apple, Apple and APPLE sort together. Accented letters sort with their plain letter: Émile comes among the E names, not after Zara. Numbers inside lines sort by value, so “Room 9” comes before “Room 10” and “Grade 2” before “Grade 12”. Spaces at the start or end of a line are trimmed first, so an extra space never pushes a name to the top.'] },
    { h: 'Common lists to alphabetize', list: ['Class lists, team rosters and guest lists.', 'Bibliographies and reading lists (put the author’s last name first).', 'Glossaries, word lists and spelling lists.', 'Product names, tags and categories for a website.', 'Keywords and email addresses, with duplicates removed.'], p: ['Paste the list as it is, one item per line. If your items are separated by commas instead, use Find and replace to turn each comma into a new line first.'] },
    { h: 'Last names, titles and other special cases', p: ['The sort reads each line from its first character, so how a line starts decides where it goes. For people, write the last name first, as in “Singh, Priya”. For titles beginning with The, A or An, libraries move those words to the end, as in “Hobbit, The”, so the title files under its main word. For a list that mixes numbers and words, numbers come before letters.'] },
  ],
  'remove-duplicate-lines': [
    { h: 'What counts as a duplicate', p: ['Two lines are duplicates when they are the same after the options you chose are applied. With Ignore case, “Alex@Example.com” and “alex@example.com” match, which is what you want for email addresses and most names. With Ignore extra spaces, spaces and tabs at the ends of a line are ignored and runs of spaces inside count as one, so a line copied with a trailing space still matches. With both off, lines must be identical character for character, which suits codes and IDs where case matters.'] },
    { h: 'Three ways to use it', list: ['Keep one copy of each line: the usual clean-up, for mailing lists, keyword lists and logs.', 'Keep only lines that appear once: shows the entries that have no match, for example people on one list but not repeated on another when the two lists are pasted together.', 'List only the lines that repeat: one copy of each repeated line, for finding double bookings, repeated orders or copied entries.'], p: ['Whichever you choose, the table under the result lists the lines that repeated and how many copies there were, most frequent first.'] },
    { h: 'Comparing two lists', p: ['To find the entries that are in both of two lists, paste one under the other and choose List only the lines that repeat (make sure neither list has repeats of its own first). To find entries in only one of them, choose Keep only lines that appear once. For a line-by-line comparison that keeps both lists side by side, use Compare two texts instead.'] },
  ],
  'find-and-replace': [
    { h: 'Everyday clean-up jobs', p: ['Most find-and-replace jobs are small and repetitive. A few that come up often:'], list: ['Comma-separated list to one item per line: find “, ” and replace with \\n.', 'Lines to a comma-separated list: find \\n and replace with “, ”.', 'Remove double spaces: find two spaces and replace with one; repeat until no matches.', 'Remove every tab: find \\t and leave Replace empty.', 'Change a name throughout a document: tick Whole words so “Ann” does not change “Annual”.'] },
    { h: 'Regular expressions in brief', p: ['Tick Regular expression to search for patterns instead of exact text. \\d matches a digit and \\w a letter, digit or underscore; + means one or more and * zero or more; ^ and $ match the start and end of a line; [abc] matches one of the listed characters; and parentheses capture a part of the match that you can reuse in Replace as $1, $2 and so on. For example, find ^\\s+ and replace with nothing to remove the indentation from every line, or find (\\w+)@(\\w+) and replace with $1 at $2.'] },
    { h: 'Checking before you copy', p: ['Every replacement is highlighted in the result, so you can scan for changes you did not intend before copying. The count shows how many matches there were; if a pattern matches nothing, check Ignore case and Whole words, which narrow the search. Your original text is never changed until you press Use result as text, which makes the result the new input for another round of replacements.'] },
  ],
  'lorem-ipsum-generator': [
    { h: 'Where lorem ipsum comes from', p: ['Lorem ipsum is adapted from a passage in Cicero’s philosophical work De finibus bonorum et malorum, “On the ends of good and evil”, written in 45 BC. Words were cut off and letters dropped, so “dolorem ipsum” became “lorem ipsum”, and the result looks like Latin without being readable as it. Printers and designers adopted it as dummy text because its mix of word lengths resembles real text. This generator builds new sentences from the words of that passage, which is in the public domain.'] },
    { h: 'How much text to generate', list: ['A headline or button: 3 to 8 words.', 'A card or product description: 1 or 2 sentences.', 'A blog post preview: 1 paragraph.', 'A full article or page layout: 4 to 6 paragraphs.', 'Testing a text field’s limit: the exact number of words or characters it should accept.'], p: ['The message under the text gives the word and character count, so you can match a real word limit.'] },
    { h: 'When to use real text instead', p: ['Placeholder text is useful early on, but it hides problems that real content shows: headings that are much longer than expected, names with long words that break a layout, or translations that run much longer than English. Before a design is finished, test it with realistic text in every language it will use. And never publish a page with lorem ipsum still on it; search for “lorem” before going live.'] },
  ],
  'random-number-generator': [
    { h: 'Ways to use it', list: ['Pick a winner: number the entries, then draw one number from 1 to the number of entries.', 'Draw raffle tickets or prizes without repeats.', 'Choose a random sample: draw, say, 20 unique numbers from 1 to the number of rows in a list.', 'Make up practice sums or test data, with decimals if needed.', 'Decide who goes first, or pick a page, question or exercise at random.'], p: ['With No repeats ticked, every number in the result is different, as if drawn from a hat without putting any back.'] },
    { h: 'How the numbers are made fair', p: ['Computers produce random bits, and turning them into a number in a range is where many generators go slightly wrong. Taking the remainder after division makes low numbers a little more likely whenever the range does not divide evenly into the number of possible bit patterns. This tool uses rejection sampling: it draws 64 random bits, throws the draw away if it falls in the small uneven part at the top, and draws again. The result is exactly uniform: in a range of 1 to 100, every number has a chance of exactly 1 in 100.'] },
    { h: 'Large ranges and many numbers', p: ['Ranges can be as wide as about eighteen digits on each side, including negative numbers, and up to 10,000 numbers can be drawn at once. When most numbers of a small range are needed without repeats, the tool shuffles the range itself rather than drawing again and again, so even drawing all 1,000 numbers from 1 to 1,000 is instant. With decimals, the numbers are drawn in steps of the chosen precision, such as 0.01, and every step is equally likely.'] },
  ],
  'spin-the-wheel': [
    { h: 'Ideas for the wheel', list: ['Where to eat, what to cook or what to watch tonight.', 'Chores, tasks or the order of turns in a game.', 'Prizes for a giveaway or a classroom reward.', 'Questions for a quiz, icebreaker or study session.', 'Exercises for a workout or stretches for a break.'], p: ['Type the options in any order; each one gets an equal slice with its own colour, and the wheel shrinks the labels to fit as the list grows.'] },
    { h: 'How the winner is chosen', p: ['A physical wheel can be biased by friction, balance or how hard it is spun. This one is not: when you press Spin, the winner is drawn first with secure random numbers, each entry having exactly the same chance, and the wheel then turns several times and slows to a stop on the slice that was drawn. If your device asks for reduced motion, the wheel goes straight to the result without the long spin.'] },
    { h: 'Picking without repeats', p: ['Tick Remove the winner after each spin and each winner is taken off the list once it has been picked, so the next spin chooses among the rest. That is how to draw several prizes, set an order of turns or make sure every task is assigned once. Results are listed in the order they were picked, and Shuffle list mixes the entries on the wheel if you want a new arrangement.'] },
  ],
  'random-name-picker': [
    { h: 'In the classroom', p: ['Random name pickers help teachers call on students fairly instead of hearing from the same hands every time. Paste the class list at the start of the lesson, keep Remove the winner ticked, and each spin picks someone who has not yet been called; when the wheel is empty, paste the list again. Students can see the wheel on a projector or whiteboard, which makes the choice visibly fair. The same works for choosing groups: spin to fill the first group, then the next.'] },
    { h: 'Giveaways and prize draws', p: ['For a small giveaway, paste the names of everyone who entered, one per line, and spin once per prize with Remove the winner ticked, so nobody wins twice. If people earned extra entries, list their name once per entry. Remove obvious duplicates first with Remove duplicate lines, and keep the results list as a record of the order in which winners were drawn. For contests with legal rules, follow the rules that apply where you run it.'] },
    { h: 'Your list stays private', p: ['Class lists, employee names and customer details are personal information. Many online pickers save lists to their servers so you can reuse them. This one does not: the names exist only in this browser tab, are never sent anywhere, and are gone when you close the tab. Keep your list in a document of your own and paste it in when you need it.'] },
  ],
  'dice-roller': [
    { h: 'The dice', list: ['d4: a pyramid, used for small damage rolls in role-playing games.', 'd6: the ordinary die of board games.', 'd8, d10 and d12: role-playing and wargame dice.', 'd20: the main die of Dungeons & Dragons style games, for attacks and checks.', 'd100: percentile rolls, from 1 to 100.'], p: ['Choose up to ten dice of one kind at a time; the total is added up for you and each die is shown separately.'] },
    { h: 'Odds with two dice', p: ['With two six-sided dice there are 36 equally likely pairs. A total of 7 can be made six ways, so it comes up one time in six. Totals of 6 and 8 can be made five ways each, 5 and 9 four ways, 4 and 10 three ways, 3 and 11 two ways, and 2 and 12 only one way each, a chance of 1 in 36. Board games that use two dice are designed around this curve, which is why the numbers 6 and 8 are prized in many of them.'] },
    { h: 'Fair rolls, every time', p: ['Each die is rolled with your browser’s secure random numbers, turned into a face with rejection sampling so that no face is favoured, even on dice like the d10 and d12 whose sides do not divide evenly into the underlying random bits. The rolls do not depend on each other: a 6 is as likely after three 6s as at any other time. The last fifteen rolls are listed, newest first.'] },
  ],
  'flip-a-coin': [
    { h: 'Flipping many coins at once', p: ['Flip 10 or 100 coins at once to see probability at work. With 10 flips, results such as 7 heads and 3 tails are common; with 100, the share of heads usually lands between 40% and 60%; and as the running count grows into the thousands, the percentage settles closer and closer to 50%. That is the law of large numbers: the proportion evens out over many flips, even though any single flip is unpredictable and short streaks are normal.'] },
    { h: 'Using a coin to decide', p: ['A coin flip is a quick, fair way to break a tie when both choices are acceptable. Some people use it another way: flip, and notice whether you feel relieved or disappointed by the result. That feeling often tells you what you really wanted. For more than two options, use the dice roller or the spin-the-wheel picker instead.'] },
    { h: 'How the flip is made', p: ['Each flip is one fair random bit from your browser’s secure random source, the same one used for encryption: heads and tails are equally likely and nothing about earlier flips affects the next. The animation is for fun; the result is decided before it starts. Reset the count to begin a new experiment.'] },
  ],
  'online-timer': [
    { h: 'Ways to type a time', list: ['A number alone means minutes: 5 is five minutes.', 'With units: 90 s, 45 sec, 2 min, 1 h, 1 hour 20 minutes.', 'Combined: 1h 30m, 2m 30s.', 'With colons: 1:30 is one minute thirty seconds, 1:00:00 is one hour.', 'Decimals: 2.5 min is two minutes thirty seconds.'], p: ['Press Enter to start straight away, or use the quick buttons for common times.'] },
    { h: 'Timers that stay accurate', p: ['Browsers slow down pages in background tabs to save battery, so a timer that counts ticks one second at a time can fall behind. This timer records the moment it should end and compares it with the clock every time it updates, so it shows the right time as soon as you come back to the tab, and the alarm sounds on time while the tab is in the background. A paused timer remembers exactly how much time was left.'] },
    { h: 'The alarm', p: ['When the time is up, the timer beeps three times every second and a half and the display flashes, for about a minute or until you press Stop the alarm. The beep is made by your browser as a tone, with no sound file to load. Press Test sound to check the volume before you rely on it, and untick Sound when time is up for a silent timer that only flashes. Large digits makes the time readable from across a room.'] },
  ],
  'stopwatch': [
    { h: 'Using laps and splits', p: ['Press Lap at the end of each lap, repetition or section. The table gives two times for each: the lap time, how long that lap took on its own, and the total, how long since the start. Comparing lap times shows whether you kept an even pace; the total shows where you were at each point. The newest lap is at the top, so the latest split is always in view while the stopwatch keeps running.'] },
    { h: 'Ideas for the stopwatch', list: ['Running, swimming and cycling intervals.', 'Rehearsing a talk or presentation against a time limit.', 'Timing experiments in a science class.', 'Measuring how long routine tasks really take.', 'Speed puzzles, games and cooking steps.'], p: ['Keyboard shortcuts make timing easier when your hands are busy: Space starts and stops, L records a lap and R resets.'] },
    { h: 'Exact time in any tab', p: ['The stopwatch notes the moment you press Start and reads the clock each time it updates, rather than adding up ticks. Switching tabs, a busy computer or a phone dimming its screen does not make it lose time: when you look again, the total is right. Stopping and resuming keeps the time already measured. The digits show tenths of a second; the times in the lap table are rounded down to the tenth.'] },
  ],
  'countdown-timer': [
    { h: 'Counting down to an event', p: ['A visible countdown turns a date into something you can feel approaching: the days left to a holiday, an exam or a product launch. Choose the date and time, name the event, and leave the tab open on a spare screen or a wall display. The large digits update every second, showing days first and then hours, minutes and seconds. When the time arrives, the tool beeps and flashes, and then shows how long it has been since.'] },
    { h: 'Ideas for countdowns', p: ['Anything with a fixed date and time can have a countdown. Some of the most common:'], list: ['New Year, Christmas, Diwali, Eid, Lunar New Year or other holidays.', 'Birthdays, anniversaries and weddings.', 'Exams, application deadlines and tax filing dates.', 'Product launches, sales and ticket releases.', 'Retirement, a move or the end of a project.'] },
    { h: 'Time zones and clock changes', p: ['The countdown uses the time zone of the device it runs on, so midnight means midnight where you are. If the event happens in another time zone, such as a launch at 9 a.m. in New York, convert that time to your own with the Time zone converter and enter the result. Daylight saving changes between now and the event are handled automatically, because the countdown is worked out from the real dates rather than by counting hours.'] },
  ],
  'typing-test': [
    { h: 'Gross speed, net speed and accuracy', p: ['Typing tests measure speed in words per minute, where a word is any five characters, including spaces and punctuation. Gross speed counts everything you typed, right or wrong. Net speed then takes off one word per minute for each mistake left uncorrected at the end, which is why it is the number usually quoted: typing fast with many errors is not really fast. Accuracy is the share of the characters you typed that match the text. Corrections you make with Backspace cost time but not accuracy.'] },
    { h: 'How to get faster', list: ['Keep your fingers on the home row (A S D F and J K L ;) and return to it after each key.', 'Look at the screen, not the keyboard, even if it feels slower at first.', 'Aim for accuracy first; speed follows once the movements are automatic.', 'Practise little and often: ten minutes a day beats an hour once a week.', 'Sit upright with relaxed wrists and the screen at eye level.'], p: ['Take a one-minute test every few days to see your progress; the texts change, so you cannot simply memorise one.'] },
    { h: 'About the texts', p: ['The thirty texts were written for this test in plain English, about everyday things such as cooking, travel, weather and work, with ordinary punctuation and no rare words or symbols, so the test measures typing rather than spelling. Each text is fifty to sixty words long, and the next one follows automatically if you reach the end before time is up. What you type is never stored or sent anywhere.'] },
  ],
  'pdf-to-word': [
    { h: 'How the Word document is rebuilt', p: ['A PDF does not store paragraphs. It stores pieces of text, each placed at a position on the page in a given font and size. The converter puts those pieces back together:'], list: ['Pieces on the same baseline become a line; a wide gap within a line becomes a tab, which keeps simple tables and label–value lines readable.', 'Lines are joined into paragraphs using the spacing between them, first-line indents and where sentences end. Words split with a hyphen at the end of a line are joined again.', 'Text noticeably larger than the body text becomes Heading 1, 2 or 3, so the Word navigation pane and table of contents work. A short line set entirely in bold becomes a small heading.', 'Lines starting with •, –, 1. or a) become bulleted or numbered lists.', 'Pages with two columns are read down the left column, then the right.', 'Page numbers and lines repeated at the top or bottom of most pages are left out, if you choose.'] },
    { h: 'What to expect from different PDFs', p: ['Documents created from Word, Google Docs or a web page convert best: their text is stored in reading order with real fonts. Brochures, newsletters and slides with text boxes placed freely around the page come out as separate paragraphs that may need reordering. Forms convert to their printed text, not their fields; fill them with Fill PDF form instead. Scanned documents have no text to convert: read them with Image to text (OCR) first, then paste the text into Word.'] },
    { h: 'Fonts and layout in Word', p: ['The Word file uses Calibri at the size most of the PDF’s text was set in, with Word’s own Heading styles and list formatting, rather than copying every font and position from the PDF. That makes the document easy to edit and restyle: change a heading style once and every heading follows. Pictures are placed after the text of the page they were on, sized to fit the page width; move them where you need them. The page size matches the PDF’s first page.'] },
  ],
  'crop-pdf': [
    { h: 'Three ways to choose what to keep', list: ['Drag: move the box, or drag a corner to resize it. Arrow keys move the box; Shift with arrow keys resizes it.', 'Type margins: enter how many millimetres to remove from the top, right, bottom and left edges. Useful when every page should lose exactly the same amount.', 'Trim white margins: the tool finds the printed area of each page and keeps it with a small border. Each page is trimmed separately when you save.'], p: ['The page arrows let you check how the box sits on other pages before cropping.'] },
    { h: 'Cropping versus redacting', p: ['A PDF page has a visible area, and cropping changes only that: the rest of the page is still stored in the file, hidden. That is what makes cropping lossless and reversible in other PDF editors. It also means cropping is not a way to hide private information; anyone with an editor can reveal the hidden part. To remove account numbers, names or other details for good, use Redact PDF, which replaces the page with a version that no longer contains them.'] },
    { h: 'Common uses', p: ['People crop PDFs most often for these jobs:'], list: ['Scanned books and receipts: trim the dark scanner edge and the blank margins.', 'Slides exported to PDF: remove wide borders so the slide fills a phone screen.', 'Labels and tickets: keep just the label from an A4 or Letter page before printing on a label printer.', 'Odd and even pages: crop the binding margin on left and right pages differently by cropping odd pages, then even pages.'] },
  ],
  'grayscale-pdf': [
    { h: 'What gets converted', p: ['The tool changes colour where the PDF defines it, rather than taking a picture of each page:'], list: ['Text, lines and shapes set in RGB, CMYK, Lab or indexed colour become gray.', 'Photos and other pictures are converted to grayscale pictures; palette pictures only have their palette changed.', 'Gradients and shaded backgrounds are converted where their colours are defined by a formula, which covers most charts and slide backgrounds.', 'Drawings reused across pages, form field colours, comments and link borders are converted too.', 'Spot colours (special inks) are converted to the gray of their full-strength colour.'] },
    { h: 'The check after converting', p: ['After converting, the tool draws every page and looks for any pixel that still has colour. If there is none, it says so. If a page still shows colour, usually because of an unusual kind of shading or a multi-ink colour space, it names the page and offers to turn only those pages into gray pictures at 200 dpi. Those pages look the same but their text can no longer be selected, so the tool never does this without asking. You can also choose to turn every page into a gray picture, for example for a printer that misreads colour in vector files.'] },
    { h: 'Saving ink and meeting rules', p: ['Printers often use colour ink for black text in a colour document, and some print shops charge colour rates for any page that contains colour. A grayscale PDF prints with black ink only and is counted as black and white. Some applications and courts also ask for documents in black and white; converting first means what you submit looks the way it will be printed.'] },
  ],
  'resize-pdf': [
    { h: 'Common page sizes', list: ['US Letter: 8.5 × 11 in (216 × 279 mm), standard in Canada and the US.', 'US Legal: 8.5 × 14 in (216 × 356 mm), for some legal and real-estate forms.', 'A4: 210 × 297 mm, standard in most other countries.', 'A3: 297 × 420 mm, twice A4, for posters and drawings.', 'A5: 148 × 210 mm, half of A4, for booklets and notes.', 'Tabloid: 11 × 17 in, for newsletters and spreadsheets.'], p: ['Custom accepts any width and height from 1 to 200 inches, in millimetres or inches.'] },
    { h: 'How pages are placed', p: ['Each original page is placed whole on a new page, as a single unit, so its text, pictures and drawings keep their exact layout and stay sharp. With Scale content to fit, the page is enlarged or reduced until it touches the margin on two sides and is centred; nothing is cropped or stretched. With Keep content at actual size, the content is not scaled, only centred on the new page. Pages turned with a rotation setting are turned upright. Links and comments move with the content.'] },
    { h: 'Mixed-size documents', p: ['A PDF combined from scans, phone photos and exported documents often has pages of several sizes, which print unevenly and look untidy. Resizing every page to the same size, with orientation set to follow each page, makes all portrait pages the same size and all landscape pages the same size. Use the Pages box to resize only some pages, such as a single oversized appendix.'] },
  ],
  'html-formatter': [
    { h: 'Where whitespace matters in HTML', p: ['Browsers collapse runs of spaces, tabs and line breaks in text into one space, and ignore whitespace at the start and end of block-level elements and between them. That is why HTML can be indented freely around <div>, <p>, <ul>, <li>, <table> and similar elements, but not inside a sentence: between two links or two <span> elements, a space shows on the page. The formatter therefore starts new lines only next to block-level tags and inside <head>, and keeps text and inline elements on one line.'], list: ['<pre>, <textarea> and similar elements keep every space and line break.', 'Short blocks such as <li>Item</li> or <p>Hello <b>there</b></p> stay on one line.', 'Attributes are kept as written, with one space between them.'] },
    { h: 'Inline CSS and JavaScript', p: ['With “Also <script> and <style>” ticked, the code inside <style> is formatted by the CSS formatter and the code inside <script> by the JavaScript formatter, indented to match the page. Scripts of other types, such as JSON-LD data or HTML templates, are left exactly as they are. If inline code cannot be read, for example because a string is not closed, it is kept unchanged and the rest of the page is still formatted.'] },
    { h: 'Checked before it is shown', p: ['After formatting, the tool reads both versions and compares them: the same tags and attributes in the same order, the same text once whitespace is read the way browsers read it, and identical <pre> and <textarea> content. If anything differs, it shows a message instead of a result, so you never copy markup that renders differently from the original.'] },
  ],
  'html-minifier': [
    { h: 'What the minifier removes', list: ['Whitespace between block-level elements, at the start and end of blocks, and throughout <head>.', 'Extra spaces inside text: a run of spaces and line breaks becomes one space, which is how browsers show it anyway.', 'Comments, except conditional comments for old Internet Explorer and comments starting with <!--!.', 'Comments and whitespace in inline CSS and JavaScript, by the CSS and JavaScript minifiers.'], p: ['Tags, attribute values, entities such as &nbsp; and the content of <pre> and <textarea> are never changed.'] },
    { h: 'Keep the readable original', p: ['Minified HTML is hard to edit, so keep your formatted source and minify a copy each time you publish. If you only have the minified version, the HTML formatter turns it back into indented, readable markup; comments removed by minifying cannot be recovered, though, so untick Remove comments if you need them in the published copy.'] },
    { h: 'Minifying versus compression', p: ['Most web servers already send HTML compressed with gzip or Brotli, which shrinks repeated indentation very well. Minifying still helps: it reduces the size before compression, the memory the browser uses to read the page, and the bytes of pages that are inlined into emails or stored in databases. For HTML email, smaller markup also helps stay under the size at which some email apps clip a message.'] },
  ],
  'css-minifier': [
    { h: 'What is removed, and what is not', list: ['Comments, except licence comments that start with /*! or mention @license.', 'Spaces around { } ; : and , and after ( and before ).', 'Spaces around the combinators > + ~ in selectors.', 'The semicolon after the last declaration of a rule.'], p: ['Spaces inside calc() and similar functions are kept, because CSS needs a space on each side of + and −. Spaces in selectors that mean “descendant”, such as nav a, are kept, as are spaces in values such as 0 auto, and everything inside strings and url().'] },
    { h: 'Format for reading, minify for shipping', p: ['Keep your stylesheet formatted while you work on it, so changes are easy to review, and minify the copy you publish. If you receive minified CSS, from a theme or a third-party widget, press Format to make it readable before you edit it, then minify it again. Both directions are checked, so switching back and forth never changes a rule.'] },
    { h: 'How much it saves', p: ['Hand-written CSS with comments and indentation usually shrinks by 20 to 40 percent. Stylesheets that are already minified gain almost nothing. The size before and after is shown under the result, in bytes or kilobytes.'] },
  ],
  'css-formatter': [
    { h: 'How the formatted CSS is laid out', list: ['Each rule starts on a new line, with its selector list one selector per line.', 'Declarations go one per line, indented, as property: value; with the final semicolon added.', 'Rules inside @media, @supports, @layer and nested CSS are indented one more level.', 'A blank line separates top-level rules; comments stay where they were.'], p: ['Combinators get a space on each side, so .menu>li becomes .menu > li, which reads the same to the browser.'] },
    { h: 'Reading CSS from other sites and tools', p: ['Stylesheets from themes, frameworks and browser developer tools often arrive minified on one long line. Formatting them is the quickest way to find a rule, see which media query it belongs to and copy only what you need. Because the formatter only changes whitespace, the formatted copy behaves exactly like the original.'] },
    { h: 'Consistent style for a team', p: ['Formatting every stylesheet the same way, with the same indent and one declaration per line, keeps code reviews about real changes instead of spacing. Pick 2 spaces, 4 spaces or tabs to match your project. Comments and the order of rules and properties are never changed, so formatting a file twice gives the same result, and diffs stay small.'] },
  ],
  'javascript-formatter': [
    { h: 'How the code is laid out', list: ['Blocks open with { at the end of the line and close on their own line, indented one level per block.', 'Statements end their line; the three parts of a for loop stay together.', 'Operators, arrows and the parts of a conditional get spaces; calls and property access do not.', 'case and default labels are indented inside switch, with their statements one level deeper.', 'Short object literals and destructuring, such as const { a, b } = obj, stay on one line.'], p: ['Comments are kept in place, and a blank line you left between statements is kept.'] },
    { h: 'Why line breaks are treated with care', p: ['JavaScript adds missing semicolons at some line breaks. Joining return and the value after it onto one line, or splitting a++ across a line break, would change what the code does. The formatter knows these cases: a line break that could change the meaning is kept exactly as you wrote it, and a new one is never added where it could matter. Every result is then checked token by token against your code.'] },
    { h: 'Beautifying minified code', p: ['Minified scripts from websites and libraries become readable again: one statement per line, indented blocks and spaced operators. Variable names shortened by a minifier stay short, because the original names are not in the file, but the structure is easy to follow, which is usually enough to find a bug or see what a script does.'] },
  ],
  'javascript-minifier': [
    { h: 'What is removed', list: ['Comments, except licence comments (/*! …, //! …, @license, @preserve).', 'Spaces and indentation, except where two words or numbers would run together, or where joining two characters would make a different operator, as in a + +b.', 'Line breaks, except where JavaScript could insert a semicolon differently without them.'], p: ['Strings, template literals, including the code inside ${…}, and regular expressions are copied exactly, character for character.'] },
    { h: 'Good uses for a quick minify', list: ['Bookmarklets, which must fit on one line.', 'Small scripts pasted into a CMS, a tag manager or an HTML email footer.', 'Snippets embedded in a page where every kilobyte counts.', 'Sharing a script in a chat or ticket without long comments.'], p: ['For applications built with a bundler, keep using its minifier; it can also remove unused code.'] },
    { h: 'A safety check on every result', p: ['After minifying, the tool reads the result again and compares it with your code: the same tokens in the same order, and the same line breaks wherever one could change the meaning. If the check fails, nothing is shown, so a result you copy always does what your original did. We also test the minifier on thousands of real library files, checking that every result still parses.'] },
  ],
  'markdown-editor': [
    { h: 'Markdown at a glance', list: ['# Heading, ## Smaller heading', '**bold**, *italic*, ~~strikethrough~~, `code`', '[link text](https://example.com) and ![picture description](picture.png)', '- item or 1. item for lists; - [ ] and - [x] for tasks', '> quote, and > [!NOTE] or > [!TIP] for an alert box', '``` on its own line before and after a block of code', 'A footnote[^1], with [^1]: the note, anywhere below'], p: ['Tables are written with | between columns and a line of dashes under the header; a colon in that line, as in |:--:|, sets the alignment.'] },
    { h: 'Saving and using your writing', p: ['Save .md keeps the Markdown itself, which you can open here again, commit to a repository as a README or paste into any app that reads Markdown. Copy HTML gives the converted code for a CMS, a newsletter tool or a web page. Save .html creates a complete page with simple styling that opens in any browser and prints cleanly. The file name comes from your first heading.'] },
    { h: 'Private by design', p: ['Notes, drafts and internal documents often contain things you would not paste into a website that stores them. This editor runs in a sandboxed part of the page that cannot connect to the network, so your text is converted in your browser and never sent anywhere. It is also not saved: closing the tab discards it, so save an .md file when you want to keep it.'] },
  ],
  'markdown-to-html': [
    { h: 'What the HTML looks like', p: ['The converter writes plain, semantic HTML with no classes for styling, so it fits any site’s design: <h1> to <h6> with id anchors, <p>, <ul> and <ol>, <blockquote>, <table> with <thead> and <tbody>, <pre><code> for code blocks, <del> for strikethrough and checkboxes for task lists. Footnotes become a numbered reference linked to a note at the end. Alerts become a blockquote with a class such as markdown-alert-tip, which you can style.'] },
    { h: 'Heading anchors', p: ['Each heading gets an id made from its text: lower case, spaces turned into hyphens and punctuation removed, so “Getting started!” becomes getting-started. A repeated heading gets -1, -2 and so on. These are the same anchors GitHub makes, so links to sections written for GitHub keep working on your site.'] },
    { h: 'Pasting into a CMS or email tool', p: ['Most content systems have an HTML or source view: paste the copied HTML there rather than into the visual editor, which would show the tags as text. Email platforms often accept HTML blocks too; keep tables simple, because email apps support less CSS than browsers. Since the converter adds no styles of its own, your platform’s fonts and colours apply.'] },
  ],
  'svg-to-png': [
    { h: 'Vector to pixels, at the right size', p: ['An SVG is a set of drawing instructions, so it has no fixed resolution. Converting it to PNG fixes a size in pixels. This tool draws the SVG again at the chosen size rather than drawing it small and stretching the result, which is why a 64-pixel icon exported at 4× is as crisp as one designed at 256 pixels. The size of the SVG is read from its width and height, or from its viewBox when those are missing; units such as points, millimetres and inches are converted at 96 pixels per inch, as browsers do.'], list: ['App icons and favicons: export the exact sizes needed, such as 180 or 512 pixels, then use PNG to ICO for a favicon.', 'Slides and documents: 2× or 3× keeps logos sharp when zoomed or projected.', 'Print: about 300 pixels per inch of the printed width.'] },
    { h: 'Transparency and backgrounds', p: ['PNG keeps the transparent parts of the drawing, which is what you want for logos placed on coloured backgrounds. Choose a background colour when the picture will be used where transparency shows as black or grey, such as some email programs and older office software. WebP also keeps transparency and makes smaller files for websites. JPEG cannot store transparency, so it always gets a solid background.'] },
    { h: 'What can differ from the SVG', p: ['Most SVG files from design tools convert exactly. Differences come from things outside the file: fonts are taken from this device, so name common fonts or convert text to outlines in your design tool; pictures and stylesheets linked from other files or websites cannot load inside this private frame; animation and interactivity are not part of a still picture, so the first frame is drawn. The tool warns when a file uses fonts or linked files that may not appear as expected.'] },
  ],
  'svg-to-jpg': [
    { h: 'Converting many files', p: ['Open or drop a whole set of icons or illustrations at once. Each SVG is drawn at the size you chose, relative to its own size or at the width you typed, and saved with the same name and a .jpg extension, followed by its pixel size so different versions do not overwrite each other. Download them one by one or all together as a ZIP. Files that are not valid SVG are named in a message, and the rest still convert.'] },
    { h: 'Choosing quality and background', p: ['Quality 90 gives JPG files that look the same as the drawing at a fraction of a PNG’s size for most illustrations. Flat logos with large areas of one colour can show faint blotches around edges at low quality, so keep 85 or more for them. The background fills every transparent area; match it to the page or slide the picture will sit on, so the edges blend in.'], list: ['White suits documents and most websites.', 'Black or a brand colour suits slides and dark pages.', 'Need transparency? Use SVG to PNG instead.'] },
    { h: 'Sizes for common uses', p: ['Choose 2× for pictures shown on screens, which keeps them sharp on phones and high-resolution laptops. For a specific slot, such as a 1200 × 630 social preview, choose Width in pixels and type the width; the height follows the drawing’s shape. For print, multiply the printed width in inches by 300.'] },
  ],
  'crop-image': [
    { h: 'Common crop shapes', list: ['1:1 square: profile pictures, Instagram and Facebook posts, product thumbnails.', '4:5 portrait: the tallest picture Instagram shows in the feed.', '16:9: YouTube thumbnails, presentations, desktop wallpapers and video frames.', '9:16: stories, reels, TikTok and phone wallpapers.', '3:2: the shape of most camera photos and standard 4 × 6 inch prints.'], p: ['The “Size for…” list sets both the shape and the pixel size for common destinations, so a crop for a YouTube thumbnail comes out at exactly 1280 × 720.'] },
    { h: 'Cropping well', p: ['Crop to the subject, leaving a little space in the direction a person is looking or moving. For people, avoid cutting at joints such as knees and elbows. When a photo will be shown as a circle, keep the face in the middle of the square with some room above the head. The crop box shows thirds lines to help place the subject off-centre, which often looks more natural.'] },
    { h: 'Size and quality', p: ['After cropping, the picture keeps the pixels inside the box. If you also choose a smaller size, it is shrunk with Lanczos resampling for sharp detail. Enlarging a small crop cannot add detail, so the tool says when the result is larger than the cropped area. The saved file leaves out location and camera data.'] },
  ],
  'rotate-image': [
    { h: 'Straightening a tilted photo', p: ['A horizon or a doorway that leans by a degree or two is easy to fix. Drag Straighten until the line is level, or type an exact angle; positive angles turn clockwise. Turning a rectangle by a small angle leaves four empty triangles at the corners. Crop to fill keeps the largest rectangle with the original shape that has no empty corners, which is what photo editors do. The other choices keep the whole picture and fill the corners with a colour or with transparency.'], list: ['Scanned pages: rotate by quarter turns, then straighten by the small skew of the paper.', 'Horizons: straighten by eye against the preview.', 'Transparent corners need PNG or WebP; JPEG fills them with white.'] },
    { h: 'Batches of sideways photos', p: ['Photos from some phones and cameras arrive sideways in programs that ignore the orientation tag. Open them all at once: each is first turned the way the camera intended, then by your rotation, and saved with the pixels the right way up, so they look correct everywhere. Turn left or right as needed and download them together as a ZIP.'] },
  ],
  'flip-image': [
    { h: 'Flipping without losing quality', p: ['A flip only moves pixels to new positions; no pixel is changed or blended, so a flipped PNG is identical in quality to the original. A JPEG is compressed again when it is saved, so keep the quality at 90 or more, or choose PNG for pictures with text or sharp lines. Pictures from phones are turned upright from their orientation tag before flipping, so the result is mirrored the way you see it on screen, not the way the camera stored it.'] },
    { h: 'Horizontal or vertical', p: ['A horizontal flip swaps left and right, like a mirror: text reads backwards and a person facing left faces right. A vertical flip swaps top and bottom, turning the picture upside down but also mirroring it; to turn a picture upside down without mirroring, rotate it 180° instead.'], list: ['Selfies with backwards text: flip left to right.', 'A product or person that should face into the page: flip left to right.', 'Reflections in water for artwork: flip upside down.'] },
    { h: 'Many pictures, one step', p: ['Every picture opened together gets the same flip, rotation and straightening, which is useful for a set of mirrored selfies from the same camera. Each is saved as a new file in the format you choose, without location or camera data, and all of them can be downloaded as one ZIP.'] },
  ],
  'add-text-to-image': [
    { h: 'Making text readable', p: ['Text on photos is hard to read when the photo behind it is busy or has light and dark areas. A thin dark outline around white letters keeps them readable almost anywhere, which is why it is the default. A soft shadow is subtler and suits calm backgrounds. A box behind the text, a semi-transparent panel, is the clearest choice for long captions and for photos of mixed brightness.'], list: ['Keep titles short: three to six words read at a glance.', 'Size is a share of the picture’s width: 6 to 8 % suits titles, 3 to 4 % suits credits.', 'Leave space from the edge so platforms that crop the corners do not cut the text.'] },
    { h: 'Placing and batching', p: ['Click one of the nine positions to place the text at a corner, an edge or the centre, with the distance from the edge you choose; or drag the text on the preview, or tap where it should go. The same placement is used for every photo you open, relative to each picture’s size, so a set of photos gets matching captions. Each is saved as its own file, and all of them can be downloaded as a ZIP.'] },
  ],
  'watermark-image': [
    { h: 'Repeated or single', p: ['A single watermark in a corner is discreet and suits portfolios and social media, but it is easy to crop off. A repeated, angled watermark across the whole photo cannot be cropped away and is the usual choice for proofs, stock previews and product photos that others may copy. Adjust the space between repeats and the angle until the pattern covers the important parts of the picture without hiding them.'], list: ['Proofs for clients: repeated, 25 to 35 % opacity, angle −30°.', 'Social media: single, bottom right, 70 to 90 % opacity.', 'Logos: use a PNG with a transparent background for clean edges.'] },
    { h: 'Text or logo watermarks', p: ['Text watermarks can say anything, such as your name, website, a copyright line or “Proof”. A logo watermark uses your own picture; choose Logo or picture and open the file, and its size is set as a share of each photo’s width like the text. Watermarked copies are new files without location or camera data, so the original metadata of your photos is not passed on with them.'] },
  ],
  'merge-images': [
    { h: 'Size and file type', p: ['Choose the width for where the picture will be used: 1080 pixels for social posts, 1600 to 2000 for websites and email, 3000 or 4000 for printing. Each picture is scaled to its place with Lanczos resampling, the method photo editors use, so details stay sharp. JPEG makes the smallest files for photos; PNG keeps text and screenshots crisp and supports a transparent background; WebP is smaller still and suits websites.'] },
    { h: 'Choosing a layout', list: ['Side by side: before-and-after pictures, comparisons and panoramas from separate shots. All pictures get the same height.', 'Stacked: screenshots of a long conversation or web page, steps of a tutorial. All pictures get the same width.', 'Grid: product sets, event highlights, mood boards. Each picture gets an equal cell.'], p: ['The final width is fixed by the width you choose; the height follows from the pictures and the layout, and is shown on the Download button.'] },
    { h: 'Gaps, borders and background', p: ['Space adds the same gap between pictures; Border round the edge adds it around the outside too, framing the result. The background fills the gaps and, in a grid with whole pictures fitted, the empty parts of cells. Choose transparent with PNG or WebP to place the result on any colour later. For seamless results, such as joining screenshots, set Space to 0.'] },
  ],
  'photo-collage': [
    { h: 'Sizes for sharing and printing', p: ['A collage for Instagram or Facebook looks best at 1080 pixels wide with square or 4:5 cells. For a printed poster or photo book page, choose 3000 or 4000 pixels: at 300 pixels per inch, 3000 pixels prints about 25 cm (10 inches) wide. Larger widths take a little longer to build and make larger files, which Compress image can reduce for email.'] },
    { h: 'Cells, columns and cropping', p: ['Every photo gets a cell of the same shape. With Fill each cell, photos are trimmed equally from both sides to fill their cells, which gives the neatest grid; with Whole picture in each cell, nothing is trimmed and the background shows around photos of other shapes. Square cells suit most mixed sets; 4:3 suits landscape photos from cameras and phones, and 3:4 suits portraits.'], list: ['4 photos: 2 columns.', '6 or 9 photos: 3 columns.', '12 or more: 4 columns or more, and a larger width.'] },
    { h: 'Order and finishing', p: ['Photos fill the grid row by row in the order of the list; use the arrows to move a photo earlier or later, and × to remove it. Add text with Add text to image afterwards for a title, or compress the result with Compress image to send it by email. The collage is saved as one picture in JPEG, PNG or WebP.'] },
  ],
  'blur-image': [
    { h: 'What to hide before sharing', list: ['Faces of children, and of people who did not agree to appear.', 'Car number plates and house numbers, which reveal where someone lives.', 'Names, addresses and barcodes on letters, parcels, badges and tickets.', 'Screens and documents in the background of office photos.', 'Reflections in windows and glasses that show more than intended.'], p: ['Also consider removing location data: saved copies here leave it out, and Remove photo location does it without changing the picture.'] },
    { h: 'Blur, pixelate or solid box', p: ['All three replace the original pixels in the saved picture. Blur looks softest and suits faces and backgrounds; pixelate makes clear something was hidden; a solid box hides everything and is the right choice for numbers, text and documents, where a light blur could sometimes still be guessed. Strength sets how much detail is removed, as a share of the picture’s size, so the effect looks the same on small and large photos.'] },
    { h: 'Background blur', p: ['Tick “Blur everything except the areas” and mark the subject to keep it sharp while the rest of the picture is blurred, a quick way to hide a busy or private background behind a person or product. Use ovals for people and rectangles for products and documents.'] },
  ],
  'pixelate-image': [
    { h: 'Pixelating the whole picture or the background', p: ['To pixelate everything except one person or object, mark the subject and tick “Blur everything except the areas”: with Pixelate chosen, the rest of the picture becomes blocks while the marked area stays sharp. To pixelate an entire picture, for example as a teaser or a background graphic, mark the whole picture by dragging from corner to corner. Ovals suit faces; rectangles suit text, screens and plates.'] },
    { h: 'When pixelation is the right choice', p: ['Pixelation is widely recognised as deliberate censoring, so viewers understand something was hidden on purpose rather than accidentally out of focus. It suits screenshots of chats and emails that are shared as evidence, photos of documents, and news-style pictures of people. For the strongest protection of numbers and text, choose Solid box instead; for faces in a natural-looking photo, Blur.'], list: ['Larger blocks hide more: the strength sets the block size.', 'Mark each area by dragging; resize with the corner.', 'Find faces marks every face automatically.'] },
    { h: 'Exactly what is saved', p: ['The saved picture is a new file in which each block has one colour, the average of the pixels it replaced. Nothing of the original detail remains in those areas, and the rest of the picture is unchanged. Location and camera data are left out of the saved copy.'] },
  ],
  'blur-face': [
    { h: 'How faces are found', p: ['The face finder is a small neural network, the Ultra-Light-Fast-Generic-Face-Detector, published under the MIT licence. It looks at a 640 × 480 copy of the photo and, for larger photos, at overlapping sections too, then reports each face with a confidence score; boxes below 70 % are ignored. The model is compiled to WebAssembly and runs in a background task in your browser, so the page stays responsive and nothing is sent anywhere.'], list: ['Works best on faces looking towards the camera.', 'Small faces in group photos are found by the section search.', 'Profiles, faces in deep shadow and covered faces can be missed: drag over them.'] },
    { h: 'Privacy and consent', p: ['Many organisations ask for faces to be hidden before photos are published: schools and clubs for children, employers for staff who have not agreed, and journalists for bystanders. Blurring faces does not remove other identifying details, such as name badges, distinctive clothing or tattoos, so look at the whole picture before sharing, and mark anything else that identifies someone.'] },
  ],
  'ca-address-iso20022': [
    {
      h: 'Why structured addresses',
      p: [
        'Older payment formats carried an address as a few free-text lines. Payment networks are moving to structured addresses, where the town, postal code and country each have their own field, because they make sanctions screening and routing more reliable. Many networks are phasing out unstructured-only addresses during 2025 and 2026. Converting a Canadian address by hand is fiddly because Canadians write units, suites and provinces in several ways; this tool does the split for you.',
      ],
    },
    {
      h: 'How the fields map',
      list: [
        'BldgNb: the civic number, such as 123.',
        'StrtNm: the street name with its type and direction, such as Example St W.',
        'Room: the unit, suite, apartment or bureau. In "5-123 Example St", the 5 before the dash is the unit.',
        'PstBx: the PO box number. Station details such as "Stn A" have no structured field and are reported as dropped.',
        'TwnNm: the city or town.',
        'CtrySubDvsn: the two-letter province or territory code, such as ON or QC. Full names in English or French are converted.',
        'PstCd: the postal code in the form A1A 1A1.',
        'Ctry: CA.',
      ],
      p: [],
    },
    {
      h: 'The postal code checks',
      p: [
        'A Canadian postal code alternates letter, digit, letter, space, digit, letter, digit. The letters D, F, I, O, Q and U are never used, and W and Z never appear first. The first letter also tells you the region: A for Newfoundland and Labrador, B for Nova Scotia, C for Prince Edward Island, E for New Brunswick, G, H and J for Quebec, K, L, M, N and P for Ontario, R for Manitoba, S for Saskatchewan, T for Alberta, V for British Columbia, X for the Northwest Territories and Nunavut, and Y for Yukon. The tool flags a postal code that does not fit the province given, which usually means a typo in one or the other.',
      ],
    },
    {
      h: 'French addresses',
      p: [
        'Quebec addresses often put the street type first and the province in parentheses, as in "1000 rue Exemple, bureau 300, Montréal (Québec) H3B 0A1". The tool recognises bureau and app. for units, and Québec, Quebec, QC and PQ for the province, and keeps the street name in the order it was written.',
      ],
    },
    {
      h: 'Limits',
      p: [
        'The tool applies format rules only. It has no address database, so it cannot confirm that an address exists or correct a misspelt street. Rural routes (RR), general delivery and site and compartment addresses have no building number; the tool puts them in the street name field with a note, so check them before use. Station details after a PO box are reported as dropped. It also checks the field length limits of the ISO 20022 address type, such as 35 characters for the town and 70 for the street name.',
      ],
    },
  ],
};
