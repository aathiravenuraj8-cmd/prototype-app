export interface QuizCard {
  id: string;
  text: string;
  scam: boolean;
  why: string;
}

/** Ten cards built from real Indian scam patterns (and a few genuine messages). */
export const QUIZ: QuizCard[] = [
  {
    id: 'q1',
    text: 'SMS: “Your electricity will be disconnected tonight at 9:30 PM. Call officer 98xxxxxx21 immediately.”',
    scam: true,
    why: 'Utility boards never threaten same-night cut-offs from a mobile number.',
  },
  {
    id: 'q2',
    text: 'Google Pay: “Collect request ₹2,000 from Amazon Refund. Enter UPI PIN to receive.”',
    scam: true,
    why: 'You never enter a UPI PIN to receive money. A PIN always sends money.',
  },
  {
    id: 'q3',
    text: 'SBI: “₹500 debited from A/c XX4521 at Campus Canteen. Not you? Call the number on your card.”',
    scam: false,
    why: 'A plain debit alert that tells you to use the number on your card is normal.',
  },
  {
    id: 'q4',
    text: 'WhatsApp: “Work from home! Like YouTube videos, earn ₹5,000/day. Pay ₹999 to join the task group.”',
    scam: true,
    why: 'Task scams ask for an “joining fee” and then demand more.',
  },
  {
    id: 'q5',
    text: 'Call: “This is CBI. A parcel with drugs is in your name. Stay on video call, this is a digital arrest.”',
    scam: true,
    why: 'There is no such thing as a “digital arrest”. Police never ask for money on video calls.',
  },
  {
    id: 'q6',
    text: 'IRCTC: “Your PNR 4521378890 is confirmed. Coach B2, Berth 34.”',
    scam: false,
    why: 'Booking confirmations with no link or payment request are safe.',
  },
  {
    id: 'q7',
    text: 'Instagram ad: “Invest ₹10,000 in our crypto bot, get ₹20,000 in 30 days, guaranteed!”',
    scam: true,
    why: 'Guaranteed, doubled returns are the #1 investment-scam sign.',
  },
  {
    id: 'q8',
    text: 'SMS: “Dear user, your PAN is not linked to KYC. Update at hdfc-kyc.top or account will be blocked.”',
    scam: true,
    why: 'Look-alike link (.top) + threat + KYC = classic phishing.',
  },
  {
    id: 'q9',
    text: 'Friend on WhatsApp: “New number, phone lost. Urgently need ₹8,000, will return tomorrow.”',
    scam: true,
    why: 'Call the friend’s old number first. “New number + urgent money” is an impersonation scam.',
  },
  {
    id: 'q10',
    text: 'College portal email: “Semester fee receipt attached. Pay only via the official ERP site.”',
    scam: false,
    why: 'Pointing you to the official site, with no pressure, is a safe sign.',
  },
];
