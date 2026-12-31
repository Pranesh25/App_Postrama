import type { ImageSourcePropType } from "react-native";

export type DownEpisode = {
  title: string;
  image: ImageSourcePropType;
  imageAlt: string;
  chapters: string[];
  testimonials: { quote: string; name: string }[];
  button?: { label: string; to: "/blog" | "/communities" };
};

export const DOWN_EPISODES: DownEpisode[] = [
  {
    title: "The Domain Heist",
    image: require("../../assets/down/ep1.jpg"),
    imageAlt: "The CEO trading his laptop for a bag of groceries",
    chapters: [
      "Chapter 1: He had two options: groceries or a shiny domain name. He chose the domain.",
      "Chapter 2: The domain tasted terrible. He traded it back for bread.",
      "Chapter 3: The servers found out. They left without saying goodbye.",
    ],
    testimonials: [
      { quote: "I asked for a refund. He sent me a sticker of a refund.", name: "Rahul, definitely real" },
      { quote: "Best website I've ever stared at while it loaded forever.", name: "Priya, patient human" },
      { quote: "He offered me equity. It was a coupon for his own chai.", name: "Anonymous investor" },
      { quote: "10/10 would get disappointed again.", name: "A loyal sufferer" },
    ],
  },
  {
    title: "Coffee vs. Servers",
    image: require("../../assets/down/ep2.jpg"),
    imageAlt: "The CEO hugging a giant coffee mug while a server sparks",
    chapters: [
      "Chapter 1: The budget had room for one thing: coffee or servers.",
      "Chapter 2: Coffee kept him awake. The servers did not get the same courtesy.",
      "Chapter 3: Now he's wide awake, watching a website that isn't.",
    ],
    testimonials: [
      { quote: "His server runs on hopes and prayers. Mostly prayers.", name: "Karan, IT guy" },
      { quote: "I've seen potatoes with better uptime.", name: "A potato farmer" },
      { quote: "He said 'it works on my machine'. His machine was sold.", name: "Neha, ex-roommate" },
      { quote: "Five stars for the caffeine, zero for the cloud.", name: "Barista, Patna" },
    ],
  },
  {
    title: "The Investor Pitch to His Mom",
    image: require("../../assets/down/ep3.jpg"),
    imageAlt: "The CEO pitching a falling chart to his unimpressed mother",
    chapters: [
      "Chapter 1: He walked into his first investor meeting. It was his mom.",
      "Chapter 2: She asked when he'd get a real job. The chart answered for him.",
      "Chapter 3: Funding round result: one cup of tea and a long sigh.",
    ],
    testimonials: [
      { quote: "He's a good boy. The website, not so much.", name: "His mom" },
      { quote: "His pitch deck had 40 slides. 39 said 'trust me bro'.", name: "Uncle at the wedding" },
      { quote: "Valuation: one samosa, slightly cold.", name: "Local angel investor" },
      { quote: "I invested my lunch money. Still waiting for lunch.", name: "Little cousin" },
    ],
  },
  {
    title: "Selling His Chair on OLX",
    image: require("../../assets/down/ep4.jpg"),
    imageAlt: "The CEO photographing his office chair to sell it",
    chapters: [
      "Chapter 1: Cost cutting began with the office plants. Then the office.",
      "Chapter 2: Only the chair was left. He listed it as 'CEO-tested, slightly sad'.",
      "Chapter 3: Now he stands for his principles. Mostly because he has no chair.",
    ],
    testimonials: [
      { quote: "Bought his chair. It still smells like broken dreams.", name: "OLX buyer" },
      { quote: "He bargained for 40 minutes over 50 rupees.", name: "Chair enthusiast" },
      { quote: "He works standing up now. Calls it a 'startup thing'.", name: "Neighbour" },
      { quote: "The chair has more net worth than him.", name: "His accountant (unpaid)" },
    ],
  },
  {
    title: "The AI Wrote His Apology",
    image: require("../../assets/down/ep5.jpg"),
    imageAlt: "A robot typing a long apology while the CEO hides",
    chapters: [
      "Chapter 1: The site went down. Again. He was too ashamed to write the apology.",
      "Chapter 2: So he asked the AI. It wrote 14 pages and a poem.",
      "Chapter 3: The AI now asks for a raise. He offered it more electricity. He can't afford that either.",
    ],
    testimonials: [
      { quote: "The robot is the only employee who shows up.", name: "Robot's union rep" },
      { quote: "I read the apology. I cried. Then I refreshed. Still down.", name: "Emotional user" },
      { quote: "His AI is smarter than him and it knows it.", name: "Tech reviewer" },
      { quote: "Even ChatGPT told him to touch grass.", name: "Concerned friend" },
    ],
  },
  {
    title: "Rock Bottom Has Wi-Fi",
    image: require("../../assets/down/ep6.jpg"),
    imageAlt: "The CEO at the bottom of a pit celebrating a wifi signal",
    chapters: [
      "Chapter 1: He hit rock bottom. Literally. It was a pit.",
      "Chapter 2: Then he saw it: full bars of Wi-Fi.",
      "Chapter 3: He's rebuilding Postrama from down there. Send snacks. Or rope.",
    ],
    testimonials: [
      { quote: "He calls it 'grounded leadership'.", name: "Motivational speaker" },
      { quote: "Visited him in the pit. Great signal, terrible view.", name: "Delivery guy" },
      { quote: "He's not broke, he's 'pre-rich'.", name: "His LinkedIn" },
      { quote: "Truly a rags to… more rags story.", name: "Biographer" },
    ],
  },
  {
    title: "The Cat Did It",
    image: require("../../assets/down/ep7.jpg"),
    imageAlt: "A deadpan cat slowly pushing a coffee mug off the server desk",
    chapters: [
      "Chapter 1: Oops. The cat knocked this page off the server.",
      "Chapter 2: We're still looking for it under the couch.",
      "Chapter 3: The cat has been questioned. It blinked once. Case closed.",
    ],
    testimonials: [
      { quote: "I watched the cat do it. It made eye contact the whole time.", name: "The office plant" },
      { quote: "The mug was full of the server's hopes and dreams.", name: "Grieving keyboard" },
      { quote: "HR can't fire the cat. The cat owns 51% of the company.", name: "HR, whispering" },
      { quote: "Honestly? Respect. The cat has better uptime than the site.", name: "A visitor, still waiting" },
    ],
    button: { label: "Go Back to the Blogs", to: "/blog" },
  },
  {
    title: "The Postrama Minions",
    image: require("../../assets/down/ep8.jpg"),
    imageAlt: "Tiny ink drops and walking clipboards panicking over a missing page",
    chapters: [
      "Chapter 1: The Postrama minions searched every drafts folder.",
      "Chapter 2: This page doesn't exist. It might have gotten lost in the edit.",
      "Chapter 3: One minion is still out there with a magnifying glass. We miss him.",
    ],
    testimonials: [
      { quote: "I checked under every paper. Twice. Nothing but dust and regret.", name: "Ink Drop #4" },
      { quote: "The clipboard union has filed a formal complaint.", name: "Clipboard #2" },
      { quote: "I found the page once. Then I dropped it. Please don't tell the others.", name: "A nervous ink drop" },
      { quote: "We searched the recycle bin. Only found the CEO's savings plan.", name: "Lead investigator" },
    ],
    button: { label: "Return to the Community", to: "/communities" },
  },
];

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Changes every Sunday 00:00 IST and loops across all 8 episodes. */
export function episodeIndex(date: Date): number {
  const istDays = Math.floor((date.getTime() + IST_OFFSET_MS) / DAY_MS);
  const week = Math.floor((istDays + 4) / 7);
  const n = DOWN_EPISODES.length;
  return ((week % n) + n) % n;
}

export function currentEpisode(date = new Date()): DownEpisode {
  return DOWN_EPISODES[episodeIndex(date)];
}
