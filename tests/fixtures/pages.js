/**
 * Every page in the site. Add new pages here — smoke and chrome-parity
 * specs iterate this list, so a page added without a line here is untested.
 */
const PAGES = [
  { path: "/index.html",       name: "Home",           nav: "Home" },
  { path: "/fleet.html",       name: "Fleet",          nav: "Fleet" },
  { path: "/vehicle.html",     name: "Vehicle detail", nav: "Fleet" },
  { path: "/booking.html",     name: "Booking",        nav: null },
  { path: "/contact.html",     name: "Contact",        nav: "Contact" },
  { path: "/corporate.html",   name: "Corporate hire", nav: "Corporate Hire" },
  { path: "/about.html",       name: "About",          nav: "About" }
];

module.exports = { PAGES };
