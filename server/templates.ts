interface DeterministicBusinessInput {
  name: string;
  category: string;
  phone: string;
  address: string;
  website?: string | null;
}

export function getCategoryDeterministicFaqs(
  business: DeterministicBusinessInput,
  hoursSummary: string,
  services: string,
  priceRange: string
): Array<{ question: string; answer: string }> {
  const cat = (business.category || '').toLowerCase();

  if (
    cat.includes('health') ||
    cat.includes('hospital') ||
    cat.includes('clinic') ||
    cat.includes('dental')
  ) {
    return [
      {
        question: `What are the consultation and OPD hours at ${business.name}?`,
        answer: `Our OPD and consultation services are available during: ${hoursSummary}. For emergency cases, please contact us immediately.`,
      },
      {
        question: `Where is ${business.name} located and how can I reach it?`,
        answer: `We are located at ${business.address}. You can easily reach our facility by car, ambulance, or public transit.`,
      },
      {
        question: `How can I book a doctor appointment or contact support?`,
        answer: `You can reach our reception directly at ${business.phone} to schedule an appointment or speak with our care team.`,
      },
      {
        question: `What medical departments, tests, and treatments do you provide?`,
        answer: `We provide comprehensive healthcare services including: ${services}.`,
      },
      {
        question: `What are your consultation charges and test prices?`,
        answer: `Our pricing tier is ${priceRange}. We ensure transparent healthcare pricing and clear fee schedules.`,
      },
      {
        question: `Do you provide emergency services and 24/7 care?`,
        answer: `Yes, for medical emergencies or immediate inquiries, please call our direct hotline at ${business.phone}.`,
      },
      {
        question: `Do you have diagnostic lab, pharmacy, or testing facilities on-site?`,
        answer: `Yes, diagnostic testing and pharmacy services are available on premises for patient convenience.`,
      },
      {
        question: `What payment and insurance options do you support?`,
        answer: `We accept UPI (PhonePe, GPay, Paytm), debit/credit cards, and cash payments.`,
      },
      {
        question: `Is patient and visitor parking available?`,
        answer: `Yes, dedicated parking spaces are provided on premises for patients and visitors.`,
      },
      {
        question: `Can I get medical reports online or via message?`,
        answer: `Yes, you can request lab test reports and medical summaries directly through our support phone: ${business.phone}.`,
      },
      {
        question: `Are walk-in consultations accepted without prior booking?`,
        answer: `Yes, walk-ins are welcomed at our reception desk, though advance booking helps minimize your wait time.`,
      },
      {
        question: `Where can I find more hospital details and doctor profiles?`,
        answer: business.website
          ? `Visit our official website at ${business.website} or call us at ${business.phone}.`
          : `Call our patient support desk directly at ${business.phone} for any details.`,
      },
    ];
  }

  if (cat.includes('education') || cat.includes('school') || cat.includes('college')) {
    return [
      {
        question: `What are the operating and office hours of ${business.name}?`,
        answer: `Our administrative office and classes operate during: ${hoursSummary}.`,
      },
      {
        question: `Where is the campus located and how can I visit?`,
        answer: `Our campus is located at ${business.address}. Visitors and parents are welcomed during office hours.`,
      },
      {
        question: `How can I contact admissions or the administration office?`,
        answer: `You can reach our admissions desk directly by phone at ${business.phone}.`,
      },
      {
        question: `What academic programs, grades, or courses do you offer?`,
        answer: `We offer well-rounded education programs featuring: ${services}.`,
      },
      {
        question: `What are the fee structures and payment schedules?`,
        answer: `Our fee structure is ${priceRange}. Please contact our finance office for a full breakdown.`,
      },
      {
        question: `What is the admission procedure and eligibility?`,
        answer: `Admissions require submitting an application form, past academic records, and an interview. Call ${business.phone} to start.`,
      },
      {
        question: `Do you provide school transport and bus facilities?`,
        answer: `Yes, safe and tracked transportation is available covering major routes across the city.`,
      },
      {
        question: `What sports, lab, and library facilities are available?`,
        answer: `Our campus features modern science labs, computer suites, a well-stocked library, and sports grounds.`,
      },
      {
        question: `What payment modes are accepted for fees?`,
        answer: `School fees can be paid via online net banking, UPI, debit/credit cards, or bank demand drafts.`,
      },
      {
        question: `Are parent-teacher meetings and progress updates provided?`,
        answer: `Yes, regular PTMs and digital student progress reports are maintained for each academic term.`,
      },
      {
        question: `Do you offer scholarships or sibling discounts?`,
        answer: `Merit-based scholarships and sibling fee concessions are available. Inquire at our office: ${business.phone}.`,
      },
      {
        question: `Where can I access the academic calendar and circulars?`,
        answer: business.website
          ? `Check our official website at ${business.website} or call us at ${business.phone}.`
          : `Contact our admin office at ${business.phone} for the latest calendar and notifications.`,
      },
    ];
  }

  if (
    cat.includes('lodging') ||
    cat.includes('hotel') ||
    cat.includes('pg') ||
    cat.includes('hostel')
  ) {
    return [
      {
        question: `What are the check-in, check-out, and reception timings at ${business.name}?`,
        answer: `Our reception and support operate during: ${hoursSummary}. Check-in is flexible upon prior notification.`,
      },
      {
        question: `Where is ${business.name} located and what landmarks are nearby?`,
        answer: `We are located at ${business.address}, with convenient access to main transit and local amenities.`,
      },
      {
        question: `How can I check room availability or make a booking?`,
        answer: `You can check room availability and book your stay directly by calling ${business.phone}.`,
      },
      {
        question: `What room types and amenities are provided?`,
        answer: `Our accommodations feature: ${services}. All rooms include essential comforts and power backup.`,
      },
      {
        question: `What are your rent, room tariff, and deposit charges?`,
        answer: `Our pricing tier is ${priceRange}. Both short-term and monthly accommodation plans are available.`,
      },
      {
        question: `Are meals and food included with the stay?`,
        answer: `Hygienic, home-style breakfast, lunch, and dinner options are available for residents and guests.`,
      },
      {
        question: `Do you provide high-speed Wi-Fi and power backup?`,
        answer: `Yes, high-speed Wi-Fi throughout the premises and 24/7 generator power backup are included.`,
      },
      {
        question: `What security measures and rules are in place?`,
        answer: `We maintain 24/7 CCTV surveillance, biometric/secure entry, and dedicated on-site wardens/management.`,
      },
      {
        question: `What payment options do you accept?`,
        answer: `We accept UPI (GPay, PhonePe, Paytm), bank transfers, cards, and cash.`,
      },
      {
        question: `Is laundry and housekeeping service provided?`,
        answer: `Yes, regular housekeeping and laundry/washing facilities are provided for all residents.`,
      },
      {
        question: `Can I schedule a visit to inspect the premises?`,
        answer: `Yes, visitors are welcome to inspect rooms during daylight hours. Call ${business.phone} to confirm.`,
      },
      {
        question: `Where can I see photos and read more details?`,
        answer: business.website
          ? `Visit our official website at ${business.website} or contact ${business.phone}.`
          : `Reach out directly at ${business.phone} to receive room photos and details.`,
      },
    ];
  }

  // General Business / Retail / Services fallback
  return [
    {
      question: `What are the opening and operating hours of ${business.name}?`,
      answer: `We are open during our official operating hours: ${hoursSummary}. You are always welcome to visit us!`,
    },
    {
      question: `Where is ${business.name} located and how can I reach it?`,
      answer: `We are located at ${business.address}. You can easily navigate to us using Google Maps.`,
    },
    {
      question: `How can I contact ${business.name} directly?`,
      answer: `You can reach our team directly by phone at ${business.phone}. We are happy to assist you anytime!`,
    },
    {
      question: `What services or products do you offer?`,
      answer: `We specialize in: ${services}. All offerings are handled with top professional quality.`,
    },
    {
      question: `What are your prices and rates?`,
      answer: `Our pricing tier is ${priceRange}. We strive to provide transparent, competitive value for all our clients.`,
    },
    {
      question: `What payment methods do you accept?`,
      answer: `We accept digital UPI payments (PhonePe, Google Pay, Paytm), debit/credit cards, and cash.`,
    },
    {
      question: `Can I book an appointment or schedule an advance visit?`,
      answer: `Yes, you can schedule an appointment or place advance inquiries by calling us at ${business.phone}.`,
    },
    {
      question: `Do you provide customer support and post-service assistance?`,
      answer: `Yes, our support team is available during operating hours via call or in person at ${business.phone}.`,
    },
    {
      question: `Are parking facilities available nearby?`,
      answer: `Yes, convenient roadside parking and customer parking spaces are available near our premises.`,
    },
    {
      question: `Do you offer home delivery, parcel, or remote consultations?`,
      answer: `For delivery options or remote support details, please call our team directly at ${business.phone}.`,
    },
    {
      question: `What special offers, discounts, or packages do you have?`,
      answer: `We offer seasonal specials and custom packages. Inquire with our staff on your next visit or call ${business.phone}.`,
    },
    {
      question: `Where can I find more details or updates online?`,
      answer: business.website
        ? `You can check our official website at ${business.website} or call us at ${business.phone}.`
        : `You can contact us anytime at ${business.phone} for the latest updates.`,
    },
  ];
}
