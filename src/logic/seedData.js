export const CATEGORIES = [
  'Programming',
  'UI/UX Design',
  'Data Science',
  'Mathematics',
  'Career & Soft Skills',
  'Music & Languages',
  'Developer Tools',
];

export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function makeFutureTimeAtHour(baseNowMs, daysAhead, hour24, minute = 0) {
  const d = new Date(baseNowMs + daysAhead * DAY_MS);
  d.setHours(hour24, minute, 0, 0);
  return d.getTime();
}

function addSlot(slots, nextSlotIdObj, offerId, startMs, durationMinutes) {
  const id = `SL-${nextSlotIdObj.val++}`;
  slots.push({
    id,
    offerId,
    startTime: new Date(startMs).toISOString(),
    endTime: new Date(startMs + durationMinutes * 60 * 1000).toISOString(),
    isBooked: false,
    bookedByBookingId: null,
  });
}

export function createInitialState(nowMs = Date.now()) {
  const members = [
    {
      id: 'raj',
      name: 'Raj',
      tagline: 'Full-Stack & Python Peer Mentor',
      initialCredits: 10,
      balance: 10,
      totalEarned: 2,
      totalSpent: 2,
    },
    {
      id: 'priya',
      name: 'Priya',
      tagline: 'UI/UX Design & Communication Coach',
      initialCredits: 10,
      balance: 10,
      totalEarned: 2,
      totalSpent: 2,
    },
    {
      id: 'arun',
      name: 'Arun',
      tagline: 'Data Science & Applied Math Guide',
      initialCredits: 10,
      balance: 10,
      totalEarned: 2,
      totalSpent: 2,
    },
    {
      id: 'sneha',
      name: 'Sneha',
      tagline: 'Languages, Music & Career Mentor',
      initialCredits: 10,
      balance: 10,
      totalEarned: 2,
      totalSpent: 2,
    },
  ];

  const offers = [
    {
      id: 'OF-1',
      mentorId: 'raj',
      title: 'Python Problem Solving & Logic',
      category: 'Programming',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Master loops, functions, lists, and debugging with hands-on beginner coding exercises.',
      createdAt: new Date(nowMs - 7 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-2',
      mentorId: 'raj',
      title: 'React Components & Hooks',
      category: 'Programming',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 3,
      description: 'Build clean reusable React UI components and manage state effectively with useState and useEffect.',
      createdAt: new Date(nowMs - 6 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-3',
      mentorId: 'raj',
      title: 'Git, GitHub & Clean Workflows',
      category: 'Developer Tools',
      level: 'Beginner',
      durationMinutes: 45,
      creditCost: 1,
      description: 'Learn branching, commits, pull requests, and resolving merge conflicts step by step.',
      createdAt: new Date(nowMs - 6 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-4',
      mentorId: 'priya',
      title: 'Figma UI Wireframing & Prototyping',
      category: 'UI/UX Design',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Design clean mobile and web layouts, auto-layout frames, and clickable prototypes in Figma.',
      createdAt: new Date(nowMs - 6 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-5',
      mentorId: 'priya',
      title: 'Responsive CSS Grid & Flexbox',
      category: 'UI/UX Design',
      level: 'Intermediate',
      durationMinutes: 45,
      creditCost: 1,
      description: 'Structure responsive page layouts that adapt smoothly from mobile screens to desktop monitors.',
      createdAt: new Date(nowMs - 5 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-6',
      mentorId: 'priya',
      title: 'Technical Presentation & Pitching',
      category: 'Career & Soft Skills',
      level: 'Beginner',
      durationMinutes: 45,
      creditCost: 1,
      description: 'Practice explaining your engineering projects clearly for hackathons, vivas, and project demos.',
      createdAt: new Date(nowMs - 5 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-7',
      mentorId: 'arun',
      title: 'SQL Queries & Schema Design',
      category: 'Programming',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Write joins, aggregations, and normalized relational tables for real-world applications.',
      createdAt: new Date(nowMs - 5 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-8',
      mentorId: 'arun',
      title: 'Data Analysis with Pandas',
      category: 'Data Science',
      level: 'Advanced',
      durationMinutes: 90,
      creditCost: 3,
      description: 'Clean messy datasets, perform grouped aggregations, and build insightful exploratory summaries.',
      createdAt: new Date(nowMs - 4 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-9',
      mentorId: 'arun',
      title: 'Calculus & Linear Algebra Intuition',
      category: 'Mathematics',
      level: 'Advanced',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Understand matrices, eigenvalues, gradients, and how they power computer science and ML.',
      createdAt: new Date(nowMs - 4 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-10',
      mentorId: 'sneha',
      title: 'Acoustic Guitar Rhythm & Chords',
      category: 'Music & Languages',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Learn essential open chords, smooth transitions, and steady strumming patterns for beginners.',
      createdAt: new Date(nowMs - 4 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-11',
      mentorId: 'sneha',
      title: 'Conversational Spanish Practice',
      category: 'Music & Languages',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 2,
      description: 'Boost speaking confidence with guided everyday dialogues, pronunciation tips, and grammar feedback.',
      createdAt: new Date(nowMs - 3 * DAY_MS).toISOString(),
    },
    {
      id: 'OF-12',
      mentorId: 'sneha',
      title: 'Resume & Portfolio Storytelling',
      category: 'Career & Soft Skills',
      level: 'Beginner',
      durationMinutes: 45,
      creditCost: 1,
      description: 'Turn class assignments and side projects into clear, impact-driven resume bullets and portfolio stories.',
      createdAt: new Date(nowMs - 3 * DAY_MS).toISOString(),
    },
  ];

  const slots = [];
  const nextSlotIdObj = { val: 100 };

  // Generate real future slots within the next 7 days.
  // Each offer gets one near-term slot (<2h away, staggered 50-95 mins from now)
  // so <2h cancellation (50% refund) is easy to test, plus >=2h slots across days 1-6.
  offers.forEach((offer, idx) => {
    const nearTermOffsetMins = 55 + (idx % 4) * 12; // 55m to 91m from now (<2h)
    addSlot(slots, nextSlotIdObj, offer.id, nowMs + nearTermOffsetMins * 60 * 1000, offer.durationMinutes);

    // OF-3 (1 credit Git workflow) gets 2 total slots so examiners can easily test "Fully Booked"
    if (offer.id === 'OF-3') {
      addSlot(
        slots,
        nextSlotIdObj,
        offer.id,
        makeFutureTimeAtHour(nowMs, 1, 11, 0),
        offer.durationMinutes
      );
      return;
    }

    const day1Hour = 10 + (idx % 6);
    addSlot(slots, nextSlotIdObj, offer.id, makeFutureTimeAtHour(nowMs, 1, day1Hour, 0), offer.durationMinutes);

    const day2Offset = 2 + (idx % 2);
    const day2Hour = 14 + (idx % 4);
    addSlot(slots, nextSlotIdObj, offer.id, makeFutureTimeAtHour(nowMs, day2Offset, day2Hour, 30), offer.durationMinutes);

    const day3Offset = 4 + (idx % 3); // 4, 5, or 6 days ahead (always within 7 days)
    const day3Hour = 11 + (idx % 5);
    addSlot(slots, nextSlotIdObj, offer.id, makeFutureTimeAtHour(nowMs, day3Offset, day3Hour, 0), offer.durationMinutes);
  });

  // Balanced historical completed sessions (each member taught 2 credits & spent 2 credits)
  // Balances remain strictly 10 each, Total System Credits = 40, Escrow = 0, Reserve = 0.
  const bookings = [
    {
      id: 'BK-1001',
      offerId: 'OF-1',
      slotId: 'SL-HIST-1',
      learnerId: 'priya',
      mentorId: 'raj',
      creditCost: 2,
      startTime: new Date(nowMs - 4 * DAY_MS).toISOString(),
      endTime: new Date(nowMs - 4 * DAY_MS + 60 * 60 * 1000).toISOString(),
      status: 'completed',
      escrowStatus: 'released',
      escrowAmount: 2,
      refundAmount: 0,
      reserveAmount: 0,
      bookedAt: new Date(nowMs - 5 * DAY_MS).toISOString(),
      completedAt: new Date(nowMs - 4 * DAY_MS + 65 * 60 * 1000).toISOString(),
      cancelledAt: null,
    },
    {
      id: 'BK-1002',
      offerId: 'OF-4',
      slotId: 'SL-HIST-2',
      learnerId: 'arun',
      mentorId: 'priya',
      creditCost: 2,
      startTime: new Date(nowMs - 3 * DAY_MS).toISOString(),
      endTime: new Date(nowMs - 3 * DAY_MS + 60 * 60 * 1000).toISOString(),
      status: 'completed',
      escrowStatus: 'released',
      escrowAmount: 2,
      refundAmount: 0,
      reserveAmount: 0,
      bookedAt: new Date(nowMs - 4 * DAY_MS).toISOString(),
      completedAt: new Date(nowMs - 3 * DAY_MS + 65 * 60 * 1000).toISOString(),
      cancelledAt: null,
    },
    {
      id: 'BK-1003',
      offerId: 'OF-9',
      slotId: 'SL-HIST-3',
      learnerId: 'sneha',
      mentorId: 'arun',
      creditCost: 2,
      startTime: new Date(nowMs - 2 * DAY_MS).toISOString(),
      endTime: new Date(nowMs - 2 * DAY_MS + 60 * 60 * 1000).toISOString(),
      status: 'completed',
      escrowStatus: 'released',
      escrowAmount: 2,
      refundAmount: 0,
      reserveAmount: 0,
      bookedAt: new Date(nowMs - 3 * DAY_MS).toISOString(),
      completedAt: new Date(nowMs - 2 * DAY_MS + 65 * 60 * 1000).toISOString(),
      cancelledAt: null,
    },
    {
      id: 'BK-1004',
      offerId: 'OF-10',
      slotId: 'SL-HIST-4',
      learnerId: 'raj',
      mentorId: 'sneha',
      creditCost: 2,
      startTime: new Date(nowMs - 1 * DAY_MS).toISOString(),
      endTime: new Date(nowMs - 1 * DAY_MS + 60 * 60 * 1000).toISOString(),
      status: 'completed',
      escrowStatus: 'released',
      escrowAmount: 2,
      refundAmount: 0,
      reserveAmount: 0,
      bookedAt: new Date(nowMs - 2 * DAY_MS).toISOString(),
      completedAt: new Date(nowMs - 1 * DAY_MS + 65 * 60 * 1000).toISOString(),
      cancelledAt: null,
    },
  ];

  const ratings = [
    {
      id: 'RT-1',
      bookingId: 'BK-1001',
      offerId: 'OF-1',
      mentorId: 'raj',
      learnerId: 'priya',
      score: 5,
      comment: 'Very clear explanation of loops and functions!',
      createdAt: new Date(nowMs - 4 * DAY_MS + 70 * 60 * 1000).toISOString(),
    },
    {
      id: 'RT-2',
      bookingId: 'BK-1002',
      offerId: 'OF-4',
      mentorId: 'priya',
      learnerId: 'arun',
      score: 5,
      comment: 'Auto-layout tips made wireframing super fast.',
      createdAt: new Date(nowMs - 3 * DAY_MS + 70 * 60 * 1000).toISOString(),
    },
    {
      id: 'RT-3',
      bookingId: 'BK-1003',
      offerId: 'OF-9',
      mentorId: 'arun',
      learnerId: 'sneha',
      score: 4,
      comment: 'Great visual intuition for eigenvalues.',
      createdAt: new Date(nowMs - 2 * DAY_MS + 70 * 60 * 1000).toISOString(),
    },
    {
      id: 'RT-4',
      bookingId: 'BK-1004',
      offerId: 'OF-10',
      mentorId: 'sneha',
      learnerId: 'raj',
      score: 5,
      comment: 'Patient guidance on chord transitions!',
      createdAt: new Date(nowMs - 1 * DAY_MS + 70 * 60 * 1000).toISOString(),
    },
  ];

  const transactions = [
    {
      id: 'TX-1',
      memberId: 'priya',
      type: 'BOOKING_ESCROW',
      amount: -2,
      balanceAfter: 8,
      bookingId: 'BK-1001',
      offerId: 'OF-1',
      counterpartyId: 'raj',
      description: 'Booked "Python Problem Solving & Logic" (held in escrow)',
      createdAt: new Date(nowMs - 5 * DAY_MS).toISOString(),
    },
    {
      id: 'TX-2',
      memberId: 'raj',
      type: 'MENTOR_PAYOUT',
      amount: 2,
      balanceAfter: 12,
      bookingId: 'BK-1001',
      offerId: 'OF-1',
      counterpartyId: 'priya',
      description: 'Completed session payout for "Python Problem Solving & Logic"',
      createdAt: new Date(nowMs - 4 * DAY_MS + 65 * 60 * 1000).toISOString(),
    },
    {
      id: 'TX-3',
      memberId: 'arun',
      type: 'BOOKING_ESCROW',
      amount: -2,
      balanceAfter: 8,
      bookingId: 'BK-1002',
      offerId: 'OF-4',
      counterpartyId: 'priya',
      description: 'Booked "Figma UI Wireframing & Prototyping" (held in escrow)',
      createdAt: new Date(nowMs - 4 * DAY_MS).toISOString(),
    },
    {
      id: 'TX-4',
      memberId: 'priya',
      type: 'MENTOR_PAYOUT',
      amount: 2,
      balanceAfter: 10,
      bookingId: 'BK-1002',
      offerId: 'OF-4',
      counterpartyId: 'arun',
      description: 'Completed session payout for "Figma UI Wireframing & Prototyping"',
      createdAt: new Date(nowMs - 3 * DAY_MS + 65 * 60 * 1000).toISOString(),
    },
    {
      id: 'TX-5',
      memberId: 'sneha',
      type: 'BOOKING_ESCROW',
      amount: -2,
      balanceAfter: 8,
      bookingId: 'BK-1003',
      offerId: 'OF-9',
      counterpartyId: 'arun',
      description: 'Booked "Calculus & Linear Algebra Intuition" (held in escrow)',
      createdAt: new Date(nowMs - 3 * DAY_MS).toISOString(),
    },
    {
      id: 'TX-6',
      memberId: 'arun',
      type: 'MENTOR_PAYOUT',
      amount: 2,
      balanceAfter: 10,
      bookingId: 'BK-1003',
      offerId: 'OF-9',
      counterpartyId: 'sneha',
      description: 'Completed session payout for "Calculus & Linear Algebra Intuition"',
      createdAt: new Date(nowMs - 2 * DAY_MS + 65 * 60 * 1000).toISOString(),
    },
    {
      id: 'TX-7',
      memberId: 'raj',
      type: 'BOOKING_ESCROW',
      amount: -2,
      balanceAfter: 10,
      bookingId: 'BK-1004',
      offerId: 'OF-10',
      counterpartyId: 'sneha',
      description: 'Booked "Acoustic Guitar Rhythm & Chords" (held in escrow)',
      createdAt: new Date(nowMs - 2 * DAY_MS).toISOString(),
    },
    {
      id: 'TX-8',
      memberId: 'sneha',
      type: 'MENTOR_PAYOUT',
      amount: 2,
      balanceAfter: 10,
      bookingId: 'BK-1004',
      offerId: 'OF-10',
      counterpartyId: 'raj',
      description: 'Completed session payout for "Acoustic Guitar Rhythm & Chords"',
      createdAt: new Date(nowMs - 1 * DAY_MS + 65 * 60 * 1000).toISOString(),
    },
  ];

  const notifications = [
    {
      id: 'NF-1',
      memberId: 'raj',
      type: 'rating',
      message: 'Priya rated your "Python Problem Solving & Logic" session 5/5 stars.',
      createdAt: new Date(nowMs - 4 * DAY_MS + 70 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: 'NF-2',
      memberId: 'priya',
      type: 'rating',
      message: 'Arun rated your "Figma UI Wireframing & Prototyping" session 5/5 stars.',
      createdAt: new Date(nowMs - 3 * DAY_MS + 70 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: 'NF-3',
      memberId: 'arun',
      type: 'rating',
      message: 'Sneha rated your "Calculus & Linear Algebra Intuition" session 4/5 stars.',
      createdAt: new Date(nowMs - 2 * DAY_MS + 70 * 60 * 1000).toISOString(),
      read: false,
    },
    {
      id: 'NF-4',
      memberId: 'sneha',
      type: 'rating',
      message: 'Raj rated your "Acoustic Guitar Rhythm & Chords" session 5/5 stars.',
      createdAt: new Date(nowMs - 1 * DAY_MS + 70 * 60 * 1000).toISOString(),
      read: false,
    },
  ];

  return {
    version: 1,
    activeMemberId: 'raj',
    nextBookingSeq: 1005,
    nextOfferSeq: 13,
    nextSlotSeq: nextSlotIdObj.val,
    nextTxSeq: 9,
    nextNotifSeq: 5,
    cancellationReserve: 0,
    members,
    offers,
    slots,
    bookings,
    ratings,
    transactions,
    notifications,
  };
}
