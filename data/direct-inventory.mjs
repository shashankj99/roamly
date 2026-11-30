// The first departure on each route keeps its original dated seed key.
// Each additional departure uses a stable suffix so changing a time or price
// does not create another listing for the same departure.
export const flights = [
  // Key suffix, origin, destination, title, Nepal departure and arrival, price in paisa.
  ["", "KTM", "PKR", "Kathmandu to Pokhara", "09:20", "09:50", 480000],
  ["afternoon", "KTM", "PKR", "Kathmandu to Pokhara", "13:45", "14:15", 510000],
  ["", "PKR", "KTM", "Pokhara to Kathmandu", "14:15", "14:45", 470000],
  ["morning", "PKR", "KTM", "Pokhara to Kathmandu", "08:20", "08:50", 490000],
  ["", "KTM", "BWA", "Kathmandu to Bhairahawa", "11:00", "11:40", 590000],
  ["afternoon", "KTM", "BWA", "Kathmandu to Bhairahawa", "16:00", "16:40", 610000],
  ["", "BWA", "KTM", "Bhairahawa to Kathmandu", "15:15", "15:55", 570000],
  ["morning", "BWA", "KTM", "Bhairahawa to Kathmandu", "08:45", "09:25", 590000],
  ["morning", "KTM", "BHR", "Kathmandu to Bharatpur", "08:30", "08:55", 460000],
  ["afternoon", "KTM", "BHR", "Kathmandu to Bharatpur", "14:10", "14:35", 490000],
  ["morning", "BHR", "KTM", "Bharatpur to Kathmandu", "09:20", "09:45", 465000],
  ["afternoon", "BHR", "KTM", "Bharatpur to Kathmandu", "15:00", "15:25", 485000],
  ["morning", "KTM", "BIR", "Kathmandu to Biratnagar", "07:50", "08:35", 590000],
  ["afternoon", "KTM", "BIR", "Kathmandu to Biratnagar", "15:30", "16:15", 620000],
  ["morning", "BIR", "KTM", "Biratnagar to Kathmandu", "09:00", "09:45", 575000],
  ["afternoon", "BIR", "KTM", "Biratnagar to Kathmandu", "16:45", "17:30", 610000],
  ["morning", "KTM", "KEP", "Kathmandu to Nepalgunj", "08:10", "09:10", 780000],
  ["afternoon", "KTM", "KEP", "Kathmandu to Nepalgunj", "14:35", "15:35", 820000],
  ["morning", "KEP", "KTM", "Nepalgunj to Kathmandu", "09:40", "10:40", 760000],
  ["afternoon", "KEP", "KTM", "Nepalgunj to Kathmandu", "16:05", "17:05", 800000],
];

export const hotels = [
  // Key, title, destination, room type, guests per room, nightly price in paisa.
  ["pokhara-lakeside", "Lakeside double room", "Pokhara", "Double room", 2, 390000],
  ["pokhara-balcony", "Lake-view balcony room", "Pokhara", "Deluxe double", 2, 640000],
  ["pokhara-family", "Lakeside family suite", "Pokhara", "Family suite", 5, 880000],
  ["kathmandu-city", "City twin room", "Kathmandu", "Twin room", 2, 440000],
  ["kathmandu-courtyard", "Courtyard king room", "Kathmandu", "King room", 2, 690000],
  ["kathmandu-apartment", "Two-bedroom apartment", "Kathmandu", "Apartment", 5, 1050000],
  ["chitwan-family", "Family garden room", "Chitwan", "Family room", 4, 580000],
  ["chitwan-cottage", "Garden cottage", "Chitwan", "Double cottage", 2, 490000],
  ["chitwan-riverside", "Riverside suite", "Chitwan", "Suite", 3, 780000],
  ["lumbini-twin", "Garden twin room", "Lumbini", "Twin room", 2, 340000],
  ["lumbini-king", "Balcony king room", "Lumbini", "King room", 2, 520000],
  ["lumbini-family", "Two-bedroom family suite", "Lumbini", "Family suite", 5, 760000],
  ["nagarkot-double", "Hillside double room", "Nagarkot", "Double room", 2, 420000],
  ["nagarkot-view", "Sunrise-view room", "Nagarkot", "Deluxe double", 2, 660000],
  ["nagarkot-family", "Mountain-view family suite", "Nagarkot", "Family suite", 5, 890000],
];

export const rentals = [
  // Key, title, pickup, return, vehicle type, seats, daily price in paisa.
  ["kathmandu-car", "Car with driver", "Kathmandu", "Kathmandu", "Sedan", 4, 560000],
  ["kathmandu-hatchback", "Compact city car", "Kathmandu", "Kathmandu", "Hatchback", 4, 470000],
  ["kathmandu-suv", "Private SUV with driver", "Kathmandu", "Kathmandu", "SUV", 6, 850000],
  ["kathmandu-minibus", "Group minibus with driver", "Kathmandu", "Kathmandu", "Minibus", 16, 1240000],
  ["kathmandu-pokhara", "Private intercity transfer", "Kathmandu", "Pokhara", "SUV", 5, 1150000],
  ["kathmandu-pokhara-van", "Intercity group van", "Kathmandu", "Pokhara", "Van", 10, 1450000],
  ["pokhara-kathmandu-car", "Private intercity sedan", "Pokhara", "Kathmandu", "Sedan", 4, 1020000],
  ["pokhara-kathmandu-van", "Private intercity van", "Pokhara", "Kathmandu", "Van", 10, 1440000],
  ["pokhara-van", "Group van with driver", "Pokhara", "Pokhara", "Van", 10, 820000],
  ["pokhara-car", "Lakeside city sedan", "Pokhara", "Pokhara", "Sedan", 4, 510000],
  ["pokhara-suv", "Private SUV with driver", "Pokhara", "Pokhara", "SUV", 6, 790000],
  ["kathmandu-chitwan-car", "Private intercity sedan", "Kathmandu", "Chitwan", "Sedan", 4, 910000],
  ["kathmandu-chitwan-suv", "Private intercity SUV", "Kathmandu", "Chitwan", "SUV", 6, 1190000],
  ["chitwan-car", "Local car with driver", "Chitwan", "Chitwan", "Sedan", 4, 530000],
  ["chitwan-van", "Local group van with driver", "Chitwan", "Chitwan", "Van", 10, 810000],
  ["bhairahawa-lumbini-car", "Private airport transfer", "Bhairahawa", "Lumbini", "Sedan", 4, 410000],
];
