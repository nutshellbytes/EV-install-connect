import type { GuideArticle } from "@/types/guide";
import { EXTRA_EDITORIAL_GUIDES } from "@/lib/data/guides-extra";

const CORE_EDITORIAL_GUIDES: GuideArticle[] = [
  {
    slug: "ev-charger-installation-cost-uk",
    title: "How Much Does EV Charger Installation Cost in the UK?",
    metaTitle: "EV Charger Installation Cost UK (2026): £800–£1,250",
    metaDescription:
      "How much does a home EV charger cost fitted in the UK? See 2026 prices (£800–£1,250), what's included in standard quotes, extra fees & OZEV £350 grants.",
    excerpt:
      "A practical breakdown of typical UK home EV charger hardware and installation costs, what is included in a standard install, and what causes extra charges.",
    category: "Installation costs",
    publishedAt: "2026-09-12",
    updatedAt: "2026-11-24",
    readingTimeMinutes: 6,
    authorName: "EVInstallConnect Editorial Team",
    authorRole: "UK EV Charging Guidance",
    directAnswer:
      "A standard 7kW smart home EV charger installation in the UK typically costs between £800 and £1,250 supplied and fitted, depending on the charger model, cable run length, and whether additional electrical or earthing upgrades are required.",
    keyTakeaways: [
      "Standard 7kW smart charger hardware costs £500–£850; qualified installation adds £300–£500.",
      "Standard UK quotes usually cover up to 10–15m of surface-clipped cable, RCBO protection, EIC certification, Part P, and DNO notification.",
      "Long cable runs, driveway trenching, freestanding posts, or consumer unit upgrades typically add £150–£600+.",
    ],
    keywords: [
      "EV charger installation cost UK",
      "home EV charger price fitted UK",
      "7kW charger installation cost",
    ],
    sections: [
      {
        id: "typical-uk-cost-breakdown",
        heading: "What drives the total cost of a home EV charger installation?",
        paragraphs: [
          "Most UK homeowners choose a 7kW single-phase AC smart charger, which delivers roughly 25–30 miles of range per hour of charging depending on the vehicle. Total installed cost is made up of two parts: the smart charger hardware (commonly £500 to £850) and the qualified electrical installation labour and materials (commonly £300 to £500 for a standard fit).",
          "All private home EV chargers sold in Great Britain must comply with the Electric Vehicles (Smart Charge Points) Regulations 2021, which require off-peak default scheduling, randomised delay, and smart metering capability.",
        ],
      },
      {
        id: "what-is-included-standard-install",
        heading: "What is usually included in a standard installation?",
        paragraphs: [
          "While exact inclusions vary by contractor, a standard UK residential quote normally covers:",
        ],
        bullets: [
          "Mounting the charge point on a brick or masonry exterior wall or garage wall.",
          "Up to 10–15 metres of surface-clipped cable from the electricity meter or consumer unit.",
          "A dedicated RCBO or EV mini-consumer unit with surge protection where required under BS 7671.",
          "Testing, commissioning, an Electrical Installation Certificate (EIC), and Part P Building Regulations notification (England and Wales).",
          "Distribution Network Operator (DNO) notification via the Energy Networks Association (ENA) process.",
        ],
      },
      {
        id: "common-additional-costs",
        heading: "Common reasons a quote can be higher",
        paragraphs: [
          "Non-standard site conditions can add £150 to £600+ to an installation. Common factors include cable runs exceeding 15 metres, trenching across gardens or driveways, mounting on a freestanding pedestal post, upgrading an older consumer unit, or installing an external earth rod if the chosen charger does not include built-in open-PEN fault protection.",
          "If your property has a looped electricity supply shared with a neighbour or a 60A main fuse, your installer may fit dynamic load curtailment (CT clamp) or submit a DNO unlooping/upgrade application. Standard residential unlooping is often carried out free of charge by the DNO, though lead times vary by region.",
        ],
      },
    ],
    comparisonTable: {
      caption: "Indicative UK domestic EV charger installation cost components (2026 guidance)",
      headers: ["Cost component", "Typical UK range", "Notes"],
      rows: [
        ["7kW smart charger hardware", "£500 – £850", "Varies by brand, tethered vs untethered, and solar features"],
        ["Standard installation labour & materials", "£300 – £500", "Typically up to 10–15m surface-mounted cable"],
        ["Longer cable run or trenching", "£150 – £500+", "Depends on distance, ducting, and surface reinstatement"],
        ["Freestanding mounting post", "£120 – £250", "Needed when no suitable exterior wall is adjacent to parking"],
        ["OZEV grant reduction (eligible renters/flats)", "Up to £350 off", "Subject to current GOV.UK eligibility criteria"],
      ],
    },
    faqs: [
      {
        question: "How long does a home EV charger installation take in the UK?",
        answer:
          "A standard UK residential installation takes roughly 2 to 4 hours, including mounting the unit, wiring the dedicated circuit, testing under BS 7671, and pairing the smart app.",
      },
      {
        question: "Are there still UK government grants for home EV chargers?",
        answer:
          "Yes, for eligible groups: renters, flat owners with off-street parking, households with council-approved on-street cross-pavement channels, and residential landlords can still claim up to £350 via OZEV.",
      },
    ],
    sources: [
      {
        title: "Electric Vehicles (Smart Charge Points) Regulations 2021 guidance",
        organization: "GOV.UK / OPSS",
        url: "https://www.gov.uk/guidance/regulations-electric-vehicle-smart-charge-points",
      },
      {
        title: "Electric vehicle chargepoint grant for renters and flat owners",
        organization: "GOV.UK / OZEV",
        url: "https://www.gov.uk/electric-vehicle-chargepoint-grant-household",
      },
      {
        title: "EV & Heat Pump Installation Guidance",
        organization: "Energy Networks Association (ENA)",
        url: "https://www.energynetworks.org/",
      },
    ],
  },
  {
    slug: "how-to-choose-a-home-ev-charger",
    title: "How to Choose a Home EV Charger",
    excerpt:
      "Key technical and practical factors UK drivers should compare: tethered vs untethered cables, smart-tariff compatibility, solar diversion, and PEN fault protection.",
    category: "Home charging",
    publishedAt: "2026-09-18",
    updatedAt: "2026-11-22",
    readingTimeMinutes: 5,
    authorName: "EVInstallConnect Editorial Team",
    authorRole: "UK EV Charging Guidance",
    directAnswer:
      "Choose a UK-compliant 7kW smart charger based on four practical criteria: whether you prefer a tethered or untethered cable, compatibility with your electricity supplier's EV tariff, solar PV diversion if you have panels, and built-in open-PEN fault protection.",
    keyTakeaways: [
      "Tethered chargers are faster to plug in daily; untethered sockets look tidier on street-facing walls.",
      "Verify direct charger integration with dynamic UK tariffs like Octopus Intelligent Go or OVO Charge Anytime.",
      "Choose a unit with built-in open-PEN protection to avoid installing an external earth rod.",
    ],
    faqs: [
      {
        question: "Should I buy a tethered or untethered EV charger?",
        answer:
          "Choose tethered (attached 5m–8m Type 2 cable) for everyday convenience in wet UK weather, or untethered (universal socket) if you want a sleeker wall appearance or own vehicles with different cable needs.",
      },
      {
        question: "Are all new UK home EV chargers required to be smart?",
        answer:
          "Yes. Under the Electric Vehicles (Smart Charge Points) Regulations 2021, all private home and workplace charge points sold in Great Britain must include smart scheduling, security, and off-peak defaults.",
      },
    ],
    sections: [
      {
        id: "tethered-vs-untethered",
        heading: "Tethered vs untethered charge points",
        paragraphs: [
          "A tethered charger has a Type 2 cable permanently attached (typically 5m to 8m). It is faster and cleaner for everyday plugging in, especially in wet UK weather. An untethered (universal socket) unit looks neater on front-facing walls and lets you swap cable lengths, though you must fetch your own Type 2 cable from the boot each time.",
        ],
      },
      {
        id: "smart-tariffs-and-solar",
        heading: "Smart-tariff integration and solar compatibility",
        paragraphs: [
          "Dynamic UK time-of-use tariffs can substantially reduce home charging costs compared with standard variable electricity rates. Before choosing hardware, check whether your electricity supplier integrates directly with the charger's cloud API (for example, Ohme and Hypervolt support several major UK dynamic tariffs) or directly with your vehicle.",
          "If you generate solar electricity, look for a charger that supports a CT clamp to track export power and automatically adjust charging current to match surplus solar generation.",
        ],
      },
      {
        id: "safety-and-connectivity",
        heading: "Built-in PEN fault protection and reliable connectivity",
        paragraphs: [
          "Most modern UK home chargers include built-in open-PEN fault detection in accordance with BS 7671 Section 722, removing the need to drive a separate earth rod into your driveway. Also check connectivity: if your driveway has weak Wi-Fi, a unit with built-in 4G SIM connectivity or Ethernet support is more reliable for smart scheduling.",
        ],
      },
    ],
    sources: [
      {
        title: "Regulations: electric vehicle smart charge points",
        organization: "GOV.UK",
        url: "https://www.gov.uk/guidance/regulations-electric-vehicle-smart-charge-points",
      },
      {
        title: "Code of Practice for Electric Vehicle Charging Equipment Installation",
        organization: "Institution of Engineering and Technology (IET)",
        url: "https://electrical.theiet.org/",
      },
    ],
  },
  {
    slug: "ev-charger-installer-qualifications-uk",
    title: "What Qualifications Should an EV Charger Installer Have?",
    metaTitle: "EV Charger Installer Qualifications UK (NICEIC, OZEV)",
    metaDescription:
      "Check before hiring: NICEIC, NAPIT, ECA & SELECT registration, BS 7671 18th Edition, City & Guilds 2921, EIC certificates & when OZEV approval is required.",
    excerpt:
      "Learn which UK electrical certifications, competent person schemes, and EV-specific qualifications to check before hiring an installer.",
    category: "Qualifications",
    publishedAt: "2026-09-25",
    updatedAt: "2026-11-26",
    readingTimeMinutes: 5,
    authorName: "EVInstallConnect Editorial Team",
    authorRole: "UK EV Charging Guidance",
    directAnswer:
      "A qualified UK EV charger installer should be a registered electrician under a recognised competent person scheme (such as NICEIC, NAPIT, ECA, or SELECT in Scotland), qualified to BS 7671 (18th Edition), hold an EV installation qualification (such as City & Guilds 2921), and carry OZEV authorisation if you are claiming a government grant.",
    keyTakeaways: [
      "Confirm active membership on NICEIC, NAPIT, ECA, or SELECT (Scotland) public registers.",
      "Ask for BS 7671 (18th Edition) + City & Guilds 2921 (or 2919) EV qualifications.",
      "Ensure the installer provides an Electrical Installation Certificate (EIC) and Part P notification.",
    ],
    faqs: [
      {
        question: "Can any electrician install an EV charger in the UK?",
        answer:
          "Only a qualified electrician able to comply with BS 7671 Section 722, notify Building Regulations (Part P in England and Wales via a competent person scheme like NICEIC or NAPIT), and submit the ENA DNO notification should install an EV charger.",
      },
    ],
    sections: [
      {
        id: "competent-person-schemes",
        heading: "Competent person scheme registration",
        paragraphs: [
          "In England and Wales, installing a new EV charger circuit is notifiable electrical work under Part P of the Building Regulations. Using an electrician registered with a government-authorised competent person scheme—such as NICEIC or NAPIT—allows them to self-certify the installation and issue a Building Regulations Compliance Certificate.",
          "In Scotland, electrical installations follow Scottish Building Standards, and contractors are commonly registered with SELECT or NICEIC.",
        ],
      },
      {
        id: "technical-qualifications",
        heading: "EV-specific technical qualifications",
        paragraphs: [
          "EV charge points carry sustained high electrical loads for many hours and require specific earthing and protective device design under BS 7671 Section 722. Ask your installer to confirm:",
        ],
        bullets: [
          "BS 7671 (18th Edition) IET Wiring Regulations qualification.",
          "A dedicated EV charging installation qualification such as City & Guilds 2921-31/32 (or earlier 2919) or EAL equivalent.",
          "Manufacturer-approved training for the specific charger brand being installed, which can be required to maintain hardware warranty terms.",
          "Public liability insurance and clear workmanship warranty documentation.",
        ],
      },
      {
        id: "how-to-verify",
        heading: "How to verify an installer's credentials yourself",
        paragraphs: [
          "You can verify any contractor's current membership directly on the NICEIC, NAPIT, ECA, or SELECT public registers, and check OZEV-authorised installers on GOV.UK. On EVInstallConnect, we distinguish between self-declared claims and credentials that have been independently checked against official registers.",
        ],
      },
    ],
    sources: [
      {
        title: "Find an OZEV authorised EV chargepoint installer",
        organization: "GOV.UK / OZEV",
        url: "https://www.gov.uk/government/publications/electric-vehicle-homecharge-scheme-authorised-installers",
      },
      {
        title: "Find a Registered Tradesperson",
        organization: "NICEIC",
        url: "https://niceic.com/find-a-tradesperson/",
      },
      {
        title: "Find an Installer",
        organization: "NAPIT",
        url: "https://www.napit.org.uk/member-search.aspx",
      },
    ],
  },
  {
    slug: "do-you-need-permission-to-install-an-ev-charger",
    title: "Do You Need Permission to Install an EV Charger?",
    metaTitle: "Do You Need Permission for an EV Charger in the UK?",
    metaDescription:
      "UK Permitted Development rules explained: when you don't need planning permission, rules for listed buildings, flats, rentals & DNO notification steps.",
    excerpt:
      "When permitted development rights apply in the UK, when planning permission or freeholder consent is required, and how DNO notifications work.",
    category: "Regulations and grants",
    publishedAt: "2026-10-03",
    updatedAt: "2026-11-21",
    readingTimeMinutes: 5,
    authorName: "EVInstallConnect Editorial Team",
    authorRole: "UK EV Charging Guidance",
    directAnswer:
      "Most UK homeowners with private off-street parking do not need planning permission because wall-mounted EV chargers usually fall under Permitted Development rights. However, permission is generally required for listed buildings, certain conservation areas, leasehold properties, rented homes, or cables crossing public pavements.",
    keyTakeaways: [
      "Freehold houses with private driveways usually qualify under UK Permitted Development rights.",
      "Listed buildings, Article 4 conservation areas, and cables crossing public pavements require local authority consent.",
      "Renters and leaseholders always need written landlord or freeholder permission.",
    ],
    faqs: [
      {
        question: "Do I need planning permission to fit an EV charger on my house wall?",
        answer:
          "Usually no—wall-mounted home EV chargers on private off-street driveways are normally covered by Permitted Development rights, unless your property is listed or restricted by local conservation rules.",
      },
    ],
    sections: [
      {
        id: "permitted-development-uk",
        heading: "Permitted Development rules for UK homes",
        paragraphs: [
          "Under UK Permitted Development rules (subject to devolved variations in England, Scotland, Wales, and Northern Ireland), installing a wall-mounted electrical outlet for recharging an electric vehicle at a house with off-street parking generally does not require planning permission provided size and placement limits are met—for instance, keeping the casing compact and avoiding highways where restricted.",
          "If your home is a listed building or sits within a designated conservation area with Article 4 directions, check with your local planning authority before fixing equipment to an external street-facing wall.",
        ],
      },
      {
        id: "renters-and-leaseholders",
        heading: "Landlord, freeholder, and managing agent consent",
        paragraphs: [
          "If you rent your home, you must obtain written permission from your landlord before installing a charge point. If you own a leasehold flat or house with a shared car park, you will typically need consent from the freeholder or residents' management company, even if you have a dedicated parking bay.",
        ],
      },
      {
        id: "dno-notification",
        heading: "Electricity network (DNO) notification",
        paragraphs: [
          "Every EV charger installation must be notified to your regional Distribution Network Operator (DNO) by your installer under the Energy Networks Association (ENA) EV process. Depending on your existing maximum demand and fuse rating, this is either a straightforward post-installation notification or a pre-installation application.",
        ],
      },
    ],
    sources: [
      {
        title: "Planning Portal guidance on electric vehicle charging points",
        organization: "Planning Portal (England & Wales)",
        url: "https://www.planningportal.co.uk/",
      },
      {
        title: "Connecting electric vehicle chargers to the electricity network",
        organization: "Energy Networks Association (ENA)",
        url: "https://www.energynetworks.org/",
      },
    ],
  },
  {
    slug: "what-is-ozev-authorisation",
    title: "What Is OZEV Authorisation?",
    metaTitle: "What Is OZEV Authorisation? UK EV Grants Guide (2026)",
    metaDescription:
      "Learn what OZEV-approved means, who qualifies for £350 UK EV charger grants (renters, flats, landlords & WCS), and how authorised installers claim them.",
    excerpt:
      "An explanation of the Office for Zero Emission Vehicles (OZEV), why OZEV authorisation matters for UK grants, and when you do or do not need it.",
    category: "Regulations and grants",
    publishedAt: "2026-10-12",
    updatedAt: "2026-11-26",
    readingTimeMinutes: 4,
    authorName: "EVInstallConnect Editorial Team",
    authorRole: "UK EV Charging Guidance",
    directAnswer:
      "OZEV authorisation means an EV charger installer has been approved by the UK Government's Office for Zero Emission Vehicles to claim official EV charging grants—such as the EV chargepoint grant for renters and flat owners, landlord grants, or the Workplace Charging Scheme—on behalf of eligible customers.",
    keyTakeaways: [
      "Mandatory only if claiming an official UK Government OZEV grant (renters/flats, on-street, landlords, or Workplace Charging Scheme).",
      "OZEV-authorised installers submit the claim and deduct the grant directly from your invoice.",
      "Freehold homeowners paying privately still benefit from checking NICEIC, NAPIT, ECA, or SELECT registration.",
    ],
    faqs: [
      {
        question: "How do I check if an EV installer is OZEV authorised?",
        answer:
          "You can look up OZEV-authorised installers on GOV.UK's official finder or filter for OZEV-registered contractors across 25 UK cities on EVInstallConnect.",
      },
    ],
    sections: [
      {
        id: "who-is-ozev",
        heading: "What is the Office for Zero Emission Vehicles (OZEV)?",
        paragraphs: [
          "OZEV is a joint UK Government team working across the Department for Transport and the Department for Energy Security and Net Zero to support the transition to zero-emission vehicles and charging infrastructure.",
        ],
      },
      {
        id: "when-you-need-ozev",
        heading: "When do you need an OZEV-authorised installer?",
        paragraphs: [
          "You must use an OZEV-authorised installer if you are applying for a UK Government EV charging grant, because the installer submits the claim and deducts the grant from your invoice. Relevant UK schemes include:",
        ],
        bullets: [
          "EV chargepoint grant for renters and flat owners (with dedicated off-street parking).",
          "EV chargepoint and infrastructure grants for residential landlords.",
          "Workplace Charging Scheme (WCS) for eligible businesses, charities, and public sector organisations.",
          "EV chargepoint grant for households with on-street parking where an approved cross-pavement solution is permitted by the local authority.",
        ],
      },
      {
        id: "homeowners-without-grants",
        heading: "Do freehold homeowners without a grant still need an OZEV installer?",
        paragraphs: [
          "If you own a freehold house with a private driveway and are not eligible for a government grant, you are not legally required to use an OZEV-authorised installer. However, you should still hire a competent person scheme electrician (NICEIC, NAPIT, ECA, or SELECT) who holds BS 7671 and EV-specific qualifications and complies with the Smart Charge Points Regulations.",
        ],
      },
    ],
    sources: [
      {
        title: "Office for Zero Emission Vehicles (OZEV) grants overview",
        organization: "GOV.UK",
        url: "https://www.gov.uk/government/organisations/office-for-zero-emission-vehicles",
      },
      {
        title: "Workplace Charging Scheme guidance",
        organization: "GOV.UK / OZEV",
        url: "https://www.gov.uk/guidance/workplace-charging-scheme-guidance-for-applicants",
      },
    ],
  },
];

export const EDITORIAL_GUIDES: GuideArticle[] = [
  ...EXTRA_EDITORIAL_GUIDES,
  ...CORE_EDITORIAL_GUIDES,
];
