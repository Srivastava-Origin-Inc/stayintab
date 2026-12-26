// "Private alternative to X" pages: a fair comparison with a well-known online tool.
//
// Every statement about the other product must be true, checkable and dated: what the product
// says about itself on its own pages (linked in `facts`), or a plain description of how it works
// (it processes files on its servers). Say where the other product is the better choice. Product
// names are trademarks of their owners and are used only to identify them.

export interface Alternative {
  slug: string;            // page at /alternatives/<slug>/
  product: string;         // the other product's name, as its owner writes it
  hub: 'pdf' | 'image';
  title: string;
  description: string;
  h1: string;
  intro: string[];
  facts: { text: string; source: string }[]; // what the product says about itself, with the page
  rows: [string, string, string][];          // aspect, the other product, StayInTab
  tools: string[];                           // StayInTab tools that do the same jobs
  missing: string[];                         // jobs the other product does that StayInTab does not
  chooseThem: string[];                      // when the other product is the better choice
  faq: [string, string][];
}

export const CHECKED = 'December 2026';

export const alternatives: Alternative[] = [
  {
    slug: 'smallpdf',
    product: 'Smallpdf',
    hub: 'pdf',
    title: 'Smallpdf Alternative That Never Uploads Your PDFs',
    description: 'StayInTab does what most people use Smallpdf for (merge, compress, split, sign, convert) inside your browser, so your PDFs are never uploaded. Free, no account.',
    h1: 'A private alternative to Smallpdf',
    intro: [
      'Smallpdf is a popular, polished online PDF service. Like most online PDF tools, it works by uploading your file to its servers, processing it there and sending the result back. For a menu or a flyer that is fine. For a signed contract, a tax return, a medical letter or a payslip, many people would rather the file never left their computer, and many employers require it.',
      'StayInTab’s PDF tools do the common jobs, merging, compressing, splitting, reordering, signing, filling forms, redacting and converting pages to images, entirely in your browser. The PDF is opened and processed on your own device by code running in a sandboxed frame that the browser blocks from making any network request. There is nothing to delete afterwards, because nothing was sent.',
    ],
    facts: [
      { text: 'Smallpdf’s own security article says files used with its free tools are deleted from its servers after one hour, and files you choose to store in an account are kept until you delete them.', source: 'https://smallpdf.com/blog/is-smallpdf-safe' },
    ],
    rows: [
      ['Where your PDF is processed', 'On Smallpdf’s servers, after upload', 'In your browser; the file is never uploaded'],
      ['Works offline', 'No', 'Yes, once a tool has been opened'],
      ['Account', 'Optional; some features and higher limits need one', 'None, ever'],
      ['Price', 'Free with limits; paid plans', 'Free'],
      ['Office files to PDF (Word, Excel, PowerPoint)', 'Yes', 'No'],
      ['E-signature requests to other people', 'Yes', 'No: you can sign yourself, not send for signature'],
      ['Source code', 'Closed', 'Open source (Apache 2.0)'],
    ],
    tools: ['merge-pdf', 'compress-pdf', 'split-pdf', 'organize-pdf', 'sign-pdf', 'fill-pdf-form', 'redact-pdf', 'pdf-to-jpg', 'jpg-to-pdf', 'pdf-to-word', 'protect-pdf', 'ocr-pdf'],
    missing: ['Word, Excel and PowerPoint to PDF', 'PDF to Excel and PowerPoint', 'Sending documents to other people for e-signature', 'Cloud storage and team accounts'],
    chooseThem: [
      'You need to turn Word, Excel or PowerPoint files into PDFs, or the reverse for Excel and PowerPoint.',
      'You send contracts to other people to sign and want the requests tracked.',
      'Your team wants shared cloud storage and admin controls.',
    ],
    faq: [
      ['Is StayInTab really free?', 'Yes. There are no accounts, plans or limits on the number of files. Pages may show ads in the outer page, never inside the tool frame.'],
      ['How can I check that my PDF is not uploaded?', 'Open your browser’s developer tools, choose the Network tab and use a tool: it makes no requests. Or turn off your Wi-Fi after opening a tool; it keeps working.'],
      ['Are large PDFs slower?', 'Sometimes. Your own computer does the work, so a very large scan can take longer on an older phone than on a fast server. Most everyday files take a second or two.'],
    ],
  },
  {
    slug: 'ilovepdf',
    product: 'iLovePDF',
    hub: 'pdf',
    title: 'iLovePDF Alternative That Works Without Uploading',
    description: 'Merge, split, compress, rotate, sign and convert PDFs in your browser with StayInTab, a private alternative to iLovePDF: no upload, no account, works offline.',
    h1: 'A private alternative to iLovePDF',
    intro: [
      'iLovePDF offers a long list of PDF tools on the web, on the desktop and on phones. Its web tools upload each file to its servers, process it and offer the result for download; the company says uploaded files are removed automatically after a couple of hours, and you can delete them sooner from the download page.',
      'StayInTab covers the everyday PDF jobs without that round trip. Each tool runs in your browser, inside a sandboxed frame that is cut off from the network, so the PDF is read, changed and saved on your own device. That suits documents you are not allowed, or would rather not, hand to a third party: contracts, statements, identity documents, HR files.',
    ],
    facts: [
      { text: 'iLovePDF’s own help article says documents uploaded to its system are deleted automatically after two hours, and that a delete button on the download page removes them straight away.', source: 'https://www.ilovepdf.com/blog/delete-file-from-ilovepdf' },
    ],
    rows: [
      ['Where your PDF is processed', 'On iLovePDF’s servers, after upload (web tools)', 'In your browser; the file is never uploaded'],
      ['Works offline', 'With its desktop app', 'Yes, in the browser, once a tool has been opened'],
      ['Account', 'Optional; premium features need one', 'None, ever'],
      ['Price', 'Free with limits; paid plans', 'Free'],
      ['Office files to PDF', 'Yes', 'No'],
      ['Batch work on many files', 'Yes, in premium plans', 'Merge and images to PDF take many files; most tools take one PDF at a time'],
      ['Source code', 'Closed', 'Open source (Apache 2.0)'],
    ],
    tools: ['merge-pdf', 'split-pdf', 'compress-pdf', 'rotate-pdf', 'delete-pdf-pages', 'add-page-numbers', 'watermark-pdf', 'unlock-pdf', 'protect-pdf', 'pdf-to-jpg', 'images-to-pdf', 'edit-pdf'],
    missing: ['Word, Excel, PowerPoint and HTML to PDF', 'PDF to Excel and PowerPoint', 'Comparing two PDFs', 'Batch processing of many files in one go'],
    chooseThem: [
      'You need Office or HTML files converted to PDF.',
      'You process large batches of files regularly and want it automated.',
      'You prefer a desktop app with its own file management.',
    ],
    faq: [
      ['Do I need to install anything?', 'No. Open a tool in any modern browser. If you like, install StayInTab as an app from the site menu; it is the same website in its own window.'],
      ['Is the quality the same?', 'For merging, splitting, rotating and reordering, nothing is re-rendered, so pages are exactly as they were. Compression trades size for picture quality on any tool; StayInTab shows the result before you save it.'],
      ['What happens to my file when I close the tab?', 'It is gone. StayInTab keeps nothing, apart from settings such as the theme, stored in your own browser.'],
    ],
  },
  {
    slug: 'tinypng',
    product: 'TinyPNG',
    hub: 'image',
    title: 'TinyPNG Alternative: Compress Images Without Uploading',
    description: 'Compress JPG, PNG and WebP images in your browser with StayInTab, a private alternative to TinyPNG: no upload, no account, no daily limit, works offline.',
    h1: 'A private alternative to TinyPNG',
    intro: [
      'TinyPNG is the go-to image compressor for many web designers, known for good results on PNG and JPEG files. It compresses on its servers: each image is uploaded, shrunk and offered back for download.',
      'StayInTab’s image compressor does the work in your browser instead. Photos of people, scans of documents, screenshots with customer data: none of them leave your device, because the tool runs in a sandboxed frame that cannot make network requests. You choose the quality and see the size before you save, and there is no limit on how many images you compress.',
    ],
    facts: [],
    rows: [
      ['Where your image is processed', 'On TinyPNG’s servers, after upload', 'In your browser; the image is never uploaded'],
      ['Works offline', 'No', 'Yes, once the tool has been opened'],
      ['Formats', 'PNG, JPEG, WebP and AVIF', 'JPEG, PNG and WebP out; many formats in'],
      ['Target a file size (such as under 100 KB)', 'No', 'Yes'],
      ['API and CMS plugins', 'Yes', 'No'],
      ['Price', 'Free with limits; paid plans', 'Free'],
      ['Source code', 'Closed', 'Open source (Apache 2.0)'],
    ],
    tools: ['compress-image', 'compress-image-to-100kb', 'compress-image-to-50kb', 'resize-image', 'convert-image', 'png-to-webp', 'remove-exif', 'crop-image'],
    missing: ['An API for build pipelines', 'WordPress and other CMS plugins', 'AVIF output'],
    chooseThem: [
      'You want images compressed automatically in a build pipeline or a CMS.',
      'You need AVIF output.',
      'You compress thousands of images and want it done by a service.',
    ],
    faq: [
      ['Will my PNG lose transparency?', 'No. PNG and WebP output keep transparency; choosing JPEG fills transparent areas with white, as JPEG has no transparency.'],
      ['Can I compress to an exact size?', 'Yes: Compress image to 100 KB, 50 KB and 20 KB search for the best quality that fits under the size, which forms and job sites often require.'],
      ['Are photo locations removed?', 'Compressing writes a new file without the original’s camera and location data. Remove EXIF does only that, without changing the picture.'],
    ],
  },
  {
    slug: 'remove-bg',
    product: 'remove.bg',
    hub: 'image',
    title: 'remove.bg Alternative That Keeps Photos on Your Device',
    description: 'Remove image backgrounds in your browser with StayInTab: an AI model runs on your own device, so photos are never uploaded. Free, full resolution, no account.',
    h1: 'A private alternative to remove.bg',
    intro: [
      'remove.bg made one-click background removal famous, and its results on hair and complicated edges are excellent. It works on its servers: your photo is uploaded, processed by its models and returned.',
      'StayInTab’s Remove background runs an open AI model, the compact version of U²-Net, inside your browser. The photo is cut out on your own device, in a sandboxed frame that cannot reach the network, so portraits, ID photos and pictures of children never leave it. The download is free at the photo’s full resolution. Results on simple subjects are very good; on fine hair and busy backgrounds remove.bg’s larger models usually do better.',
    ],
    facts: [
      { text: 'remove.bg’s own security article says uploaded images are typically deleted within about an hour, and that its upload page asks whether an image may be used to improve the service.', source: 'https://www.remove.bg/b/prioritizing-security-and-privacy-at-remove-bg' },
    ],
    rows: [
      ['Where your photo is processed', 'On remove.bg’s servers, after upload', 'In your browser; the photo is never uploaded'],
      ['Works offline', 'No', 'Yes, once the tool and its model have loaded'],
      ['Full-resolution download', 'With credits or a plan', 'Free'],
      ['Quality on hair and complex edges', 'Excellent', 'Good on simple subjects; weaker on fine hair'],
      ['API and integrations', 'Yes', 'No'],
      ['Source code', 'Closed', 'Open source (Apache 2.0); the model is open too'],
    ],
    tools: ['remove-background', 'remove-white-background', 'transparent-signature', 'blur-face', 'crop-image', 'resize-image'],
    missing: ['Top-quality cut-outs of hair and fur', 'An API and integrations with design tools', 'Batch processing of many photos'],
    chooseThem: [
      'The photo has fine hair, fur or a cluttered background and the edge has to be perfect.',
      'You need background removal in a workflow, through an API or a design tool plug-in.',
    ],
    faq: [
      ['Why does the first use take a few seconds?', 'The AI engine and its model, about 14 MB together, load into your browser the first time. After that they are cached and start quickly, offline too.'],
      ['Can I remove a plain white background without AI?', 'Yes: Remove white background makes near-white pixels transparent, which is faster and cleaner for logos, scans and signatures.'],
      ['Is the photo used to train anything?', 'No. It never leaves your device, so it cannot be.'],
    ],
  },
];
