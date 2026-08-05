/* ============================================================
   Live Lavish — THE SINGLE SOURCE OF TRUTH

   Every page reads its fleet, extras, pickup points and contact
   details from here. Adding or changing a vehicle is a one-file
   edit; nothing about the fleet is hand-written in HTML any more.

   Deliberately a plain script assigning a global, NOT a .json file
   loaded with fetch() — fetch of a local .json is blocked by CORS
   under file://, and this site is often opened by double-clicking
   index.html. A <script> tag works under both file:// and http://.

   MAINTENANCE: `blackout` dates are absolute ISO dates and will
   drift into the past. Review them yearly. See README.md.
   ============================================================ */
(function (global) {
  "use strict";

  /* ------------------------------------------------- BUSINESS */
  var site = {
    name: "Live Lavish",
    tagline: "Premium self-drive vehicle hire.",
    // Placeholder values — well-formed so layout is honest, but not real.
    // Replace all four here and every page picks them up.
    phone: "+61 2 8000 0000",
    phoneHref: "tel:+61280000000",
    email: "hello@livelavish.com.au",
    emailHref: "mailto:hello@livelavish.com.au",
    addressLines: ["Studio by appointment", "Sydney, New South Wales"],
    hoursLines: ["Mon–Fri 8:00–18:00", "Sat 9:00–15:00", "Sun closed"],
    currency: "AUD",
    locale: "en-AU"
  };

  /* ---------------------------------------------- TAXONOMIES */
  var categories = [
    { id: "sedan",       label: "Executive sedan" },
    { id: "suv",         label: "Luxury SUV" },
    { id: "performance", label: "Performance SUV" }
  ];

  var brands = [
    { id: "mercedes",  label: "Mercedes-Benz" },
    { id: "bmw",       label: "BMW" },
    { id: "landrover", label: "Land Rover" },
    { id: "porsche",   label: "Porsche" },
    { id: "audi",      label: "Audi" }
  ];

  /* -------------------------------------------- PICKUP POINTS */
  var pickupPoints = [
    { id: "cbd",     label: "Sydney CBD studio",  surcharge: 0,   note: "By appointment, 8:00–18:00 weekdays." },
    { id: "airport", label: "Sydney Airport",     surcharge: 80,  note: "Delivered to the terminal, each way." },
    { id: "hotel",   label: "Sydney hotel",       surcharge: 80,  note: "Metropolitan hotels, each way." },
    { id: "address", label: "Metropolitan address", surcharge: 120, note: "Within 30 km of the CBD, each way." }
  ];

  /* --------------------------------------------------- EXTRAS */
  /* Union of the two lists that previously disagreed between
     vehicle.html and booking.html. `per` is "day" or "once". */
  var extras = [
    { id: "additional-driver", label: "Additional driver",       price: 25, per: "day",
      note: "Second named driver, same licence requirements." },
    { id: "reduced-excess",    label: "Reduced insurance excess", price: 45, per: "day",
      note: "Drops the excess from $3,500 to $1,000." },
    { id: "child-seat",        label: "Child seat",              price: 15, per: "day",
      note: "Fitted and checked before handover." },
    { id: "extra-km",          label: "Extra 100 km per day",    price: 60, per: "day",
      note: "On top of the included 200 km per day." },
    { id: "airport-delivery",  label: "Airport delivery",        price: 80, per: "once",
      note: "One way. Return collection is charged separately." },
    { id: "premium-cleaning",  label: "Premium cleaning",        price: 90, per: "once",
      note: "Interior detail on return, waives light-soiling fees." }
  ];

  /* ------------------------------------------------- VEHICLES */
  var vehicles = [
    {
      id: "mercedes-c-class",
      name: "Mercedes-Benz C-Class",
      brand: "mercedes",
      category: "sedan",
      year: 2024,
      rateDaily: 289,
      deposit: 1500,
      minDays: 2,
      seats: 5,
      transmission: "Automatic",
      includedKm: 200,
      status: "available",
      featured: true,
      blurb: "The most requested car in the fleet. Right-sized for city meetings, easy to park, and priced for multi-day corporate hire.",
      about: "A composed executive sedan that does the everyday work well. Quiet at speed, economical over long distances, and small enough to park anywhere in the CBD without thinking about it.",
      aboutNote: "Supplied with a full tank, a current toll tag and roadside assistance for the duration of the hire.",
      specs: [
        { k: "Engine",       v: "2.0L four-cylinder" },
        { k: "Drivetrain",   v: "Rear-wheel drive" },
        { k: "Transmission", v: "9-speed automatic" },
        { k: "Seats",        v: "5" },
        { k: "Luggage",      v: "2 large, 2 cabin" },
        { k: "Fuel",         v: "Premium unleaded" },
        { k: "Body",         v: "Sedan" },
        { k: "Colour",       v: "Obsidian Black" }
      ],
      blackout: ["2026-08-14", "2026-08-15", "2026-09-21", "2026-09-22", "2026-11-06"],
      images: {
        card: {
          src: "images/fleet/mercedes-c-class-01.jpg",
          alt: "Mercedes-Benz C-Class",
          slot: "2400 × 1029 · wide crop, vehicle centred"
        },
        gallery: [
          { src: "images/fleet/mercedes-c-class-01.jpg", alt: "Mercedes-Benz C-Class, three-quarter front", slot: "01 · exterior" }
        ]
      }
    },

    {
      id: "bmw-5-series",
      name: "BMW 5 Series",
      brand: "bmw",
      category: "sedan",
      year: 2024,
      rateDaily: 349,
      deposit: 1500,
      minDays: 2,
      seats: 5,
      transmission: "Automatic",
      includedKm: 200,
      status: "available",
      featured: false,
      blurb: "A long-distance executive sedan. Comfortable for four, quiet on the highway, and well suited to multi-day country trips.",
      about: "The 5 Series is the fleet's touring car. Adaptive suspension, a genuinely quiet cabin and a boot that takes four sets of luggage without negotiation.",
      aboutNote: "Supplied with a full tank, a current toll tag and roadside assistance for the duration of the hire.",
      specs: [
        { k: "Engine",       v: "2.0L four-cylinder" },
        { k: "Drivetrain",   v: "Rear-wheel drive" },
        { k: "Transmission", v: "8-speed automatic" },
        { k: "Seats",        v: "5" },
        { k: "Luggage",      v: "3 large, 2 cabin" },
        { k: "Fuel",         v: "Premium unleaded" },
        { k: "Body",         v: "Sedan" },
        { k: "Colour",       v: "Carbon Black" }
      ],
      blackout: ["2026-08-27", "2026-08-28", "2026-08-29", "2026-10-09"],
      images: {
        card: {
          src: "images/fleet/bmw-5-series-01.jpg",
          alt: "BMW 5 Series",
          slot: "2400 × 1029 · wide crop, vehicle centred"
        },
        gallery: [
          { src: "images/fleet/bmw-5-series-01.jpg", alt: "BMW 5 Series, three-quarter front", slot: "01 · exterior" }
        ]
      }
    },

    {
      id: "range-rover-sport",
      name: "Range Rover Sport",
      brand: "landrover",
      category: "suv",
      year: 2024,
      rateDaily: 549,
      deposit: 2000,
      minDays: 2,
      seats: 5,
      transmission: "Automatic",
      includedKm: 200,
      status: "limited",
      featured: true,
      blurb: "The default choice for client collection and weekend trips. Air suspension, quiet cabin, generous boot space for four with luggage.",
      about: "A quiet, composed SUV that suits both a city week and a long weekend. Air suspension smooths out poor surfaces, the cabin stays quiet at highway speed, and there is room for four adults with luggage.",
      aboutNote: "Supplied with a full tank, a current toll tag and roadside assistance for the duration of the hire.",
      specs: [
        { k: "Engine",       v: "3.0L six-cylinder" },
        { k: "Drivetrain",   v: "All-wheel drive" },
        { k: "Transmission", v: "8-speed automatic" },
        { k: "Seats",        v: "5" },
        { k: "Luggage",      v: "3 large, 2 cabin" },
        { k: "Fuel",         v: "Premium unleaded" },
        { k: "Body",         v: "SUV" },
        { k: "Colour",       v: "Santorini Black" }
      ],
      blackout: [
        "2026-08-11", "2026-08-12", "2026-08-13",
        "2026-09-03", "2026-09-04",
        "2026-09-18", "2026-09-19", "2026-09-20",
        "2026-10-16", "2026-10-17"
      ],
      images: {
        card: {
          src: "images/fleet/range-rover-sport-01.jpg",
          alt: "Range Rover Sport",
          slot: "2400 × 1029 · wide crop, vehicle centred"
        },
        gallery: [
          { src: "images/vehicle/range-rover-sport-01.jpg", alt: "Range Rover Sport, three-quarter front", slot: "01 · exterior" },
          { src: "images/vehicle/range-rover-sport-02.jpg", alt: "Range Rover Sport, rear three-quarter",  slot: "02 · rear" },
          { src: "images/vehicle/range-rover-sport-03.jpg", alt: "Range Rover Sport, front cabin",          slot: "03 · interior" },
          { src: "images/vehicle/range-rover-sport-04.jpg", alt: "Range Rover Sport, boot space",           slot: "04 · detail" }
        ]
      }
    },

    {
      id: "porsche-macan",
      name: "Porsche Macan",
      brand: "porsche",
      category: "performance",
      year: 2024,
      rateDaily: 479,
      deposit: 2500,
      minDays: 2,
      seats: 5,
      transmission: "Automatic",
      includedKm: 200,
      status: "available",
      featured: true,
      blurb: "Compact enough for the city, quick enough for the drive out of it. Popular for weekend hires and events.",
      about: "The Macan is the fleet's driver's car. Firm, precise and considerably faster than it needs to be, without punishing you on a city commute.",
      aboutNote: "Supplied with a full tank, a current toll tag and roadside assistance for the duration of the hire.",
      specs: [
        { k: "Engine",       v: "2.9L twin-turbo V6" },
        { k: "Drivetrain",   v: "All-wheel drive" },
        { k: "Transmission", v: "7-speed PDK" },
        { k: "Seats",        v: "5" },
        { k: "Luggage",      v: "2 large, 2 cabin" },
        { k: "Fuel",         v: "Premium unleaded" },
        { k: "Body",         v: "Performance SUV" },
        { k: "Colour",       v: "Volcano Grey" }
      ],
      blackout: ["2026-08-20", "2026-08-21", "2026-08-22", "2026-08-23", "2026-10-02", "2026-10-03"],
      images: {
        card: {
          src: "images/fleet/porsche-macan-01.jpg",
          alt: "Porsche Macan",
          slot: "2400 × 1029 · wide crop, vehicle centred"
        },
        gallery: [
          { src: "images/fleet/porsche-macan-01.jpg", alt: "Porsche Macan, three-quarter front", slot: "01 · exterior" }
        ]
      }
    },

    {
      id: "audi-q8",
      name: "Audi Q8",
      brand: "audi",
      category: "suv",
      year: 2023,
      rateDaily: 459,
      deposit: 2000,
      minDays: 2,
      seats: 5,
      transmission: "Automatic",
      includedKm: 200,
      status: "unavailable",
      featured: false,
      blurb: "Currently out of the hire fleet for scheduled work. Join the waitlist and we will contact you when it returns.",
      about: "A large, quiet coupé-profile SUV. Comfortable for four adults over long distances with a boot that still takes a full weekend's luggage.",
      aboutNote: "This vehicle is not currently available for hire. Contact us to join the waitlist.",
      specs: [
        { k: "Engine",       v: "3.0L V6" },
        { k: "Drivetrain",   v: "Quattro all-wheel drive" },
        { k: "Transmission", v: "8-speed automatic" },
        { k: "Seats",        v: "5" },
        { k: "Luggage",      v: "3 large, 2 cabin" },
        { k: "Fuel",         v: "Premium unleaded" },
        { k: "Body",         v: "SUV" },
        { k: "Colour",       v: "Mythos Black" }
      ],
      blackout: [],
      images: {
        card: {
          src: "images/fleet/audi-q8-01.jpg",
          alt: "Audi Q8",
          slot: "2400 × 1029 · wide crop, vehicle centred"
        },
        gallery: [
          { src: "images/fleet/audi-q8-01.jpg", alt: "Audi Q8, three-quarter front", slot: "01 · exterior" }
        ]
      }
    },

    {
      id: "mercedes-gle",
      name: "Mercedes-Benz GLE",
      brand: "mercedes",
      category: "suv",
      year: 2024,
      rateDaily: 429,
      deposit: 2000,
      minDays: 2,
      seats: 7,
      transmission: "Automatic",
      includedKm: 200,
      status: "available",
      featured: false,
      blurb: "The seven-seat option. Two usable rear seats, a full-size boot with them folded, and a quiet ride for the other five.",
      about: "The only seven-seater in the fleet. The third row is genuinely usable for adults over short distances and folds flat into a large flat boot when it is not needed.",
      aboutNote: "Supplied with a full tank, a current toll tag and roadside assistance for the duration of the hire.",
      specs: [
        { k: "Engine",       v: "3.0L six-cylinder" },
        { k: "Drivetrain",   v: "4MATIC all-wheel drive" },
        { k: "Transmission", v: "9-speed automatic" },
        { k: "Seats",        v: "7" },
        { k: "Luggage",      v: "4 large, 2 cabin" },
        { k: "Fuel",         v: "Premium unleaded" },
        { k: "Body",         v: "SUV" },
        { k: "Colour",       v: "Selenite Grey" }
      ],
      blackout: ["2026-09-10", "2026-09-11", "2026-10-23", "2026-10-24", "2026-10-25"],
      images: {
        card: {
          src: "images/fleet/mercedes-gle-01.jpg",
          alt: "Mercedes-Benz GLE",
          slot: "2400 × 1029 · wide crop, vehicle centred"
        },
        gallery: [
          { src: "images/fleet/mercedes-gle-01.jpg", alt: "Mercedes-Benz GLE, three-quarter front", slot: "01 · exterior" }
        ]
      }
    }
  ];

  /* ------------------------------------------- HIRE POLICIES */
  /* Shown on every vehicle page. Identical across the fleet, so it
     lives here once rather than being repeated per vehicle. */
  var policies = [
    { title: "Included kilometres", body: "200 km per day, pooled across the hire. Additional kilometres are charged at $0.85 each, invoiced after return." },
    { title: "Insurance",           body: "Comprehensive cover with a standard excess of $3,500. Reduce the excess to $1,000 for $45 per day, selectable at booking." },
    { title: "Security deposit",    body: "Pre-authorised on the primary driver's credit card at handover and released within five to seven business days after return." },
    { title: "Minimum hire",        body: "Two days. Weekly rates apply automatically from seven days, monthly rates from 28 days." },
    { title: "Driver requirements", body: "25 or over, holding a full unrestricted licence for at least two years. Overseas licences accepted with an English translation or International Driving Permit." },
    { title: "Fuel policy",         body: "Full to full. Return at the same level or we refuel at cost plus a $45 service fee." },
    { title: "Pickup and return",   body: "Sydney CBD by appointment, 8:00–18:00 weekdays. Delivery to Sydney Airport, hotels and metropolitan addresses from $80 each way." }
  ];

  global.LL_DATA = {
    site: site,
    categories: categories,
    brands: brands,
    pickupPoints: pickupPoints,
    extras: extras,
    vehicles: vehicles,
    policies: policies
  };
})(window);
