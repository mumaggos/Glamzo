const fs = require('fs');
const path = 'public/locales/en/translation.json';
const data = JSON.parse(fs.readFileSync(path, 'utf8'));

data.home.heroTitle1 = "The best appointments";
data.home.heroTitle2 = "for Beauty and Wellness";
data.home.heroSubtitle = "Find and book online haircuts, esthetics, barbers and massages. Fast, simple and secure.";

data.home.feature1Title = "24/7 Bookings";
data.home.feature1Desc = "Don't wait for the salon to open. Find available times and book anytime, day or night, instantly.";
data.home.feature2Title = "Trusted Partners";
data.home.feature2Desc = "Access portfolios and read 100% authentic reviews from real clients. Ensure service quality before your visit.";
data.home.feature3Title = "Effortless Management";
data.home.feature3Desc = "No hidden fees and full security. Reschedule, change or cancel your bookings directly through your client dashboard.";

data.home.seoTitle = "Glamzo | Premium Beauty Bookings & Platform";
data.home.seoDesc = "Book your hair, beauty and wellness appointments with the best professionals in Portugal. Fast, secure, 24/7.";

fs.writeFileSync(path, JSON.stringify(data, null, 2));
console.log('Fixed EN translation');
