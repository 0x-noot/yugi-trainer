// Additional physical-deck cards. Official database URLs included per card.
import type { CardData } from "./types";
export const CURRENT_CARD_DATA: CardData[] = [
  {
    "id": "angel-statue-azurune",
    "name": "Angel Statue - Azurune",
    "konamiId": 15770,
    "passcode": 44822037,
    "cardType": "trap",
    "officialText": "Special Summon this card as an Effect Monster (Fairy/LIGHT/Level 4/ATK 1800/DEF 1800). (This card is also still a Trap.) Once per turn, when your opponent would Special Summon a monster(s) while this card is in your Monster Zone: You can send to the GY, 1 Continuous Trap in your Monster Zone that was Special Summoned from the Spell & Trap Zone; negate the Summon, and if you do, destroy that monster(s). When this card in the Monster Zone is destroyed by battle: You can destroy the monster that destroyed this card.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=15770",
    "decks": [
      "owned-current"
    ],
    "trapKind": "continuous",
    "trapMonster": {
      "kind": "effect",
      "race": "Fairy",
      "attribute": "LIGHT",
      "level": 4,
      "atk": 1800,
      "def": 1800
    }
  },
  {
    "id": "book-of-moon",
    "name": "Book of Moon",
    "konamiId": 5432,
    "passcode": 14087893,
    "cardType": "spell",
    "officialText": "Target 1 face-up monster on the field; change that target to face-down Defense Position.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=5432",
    "decks": [
      "owned-current"
    ],
    "spellKind": "quick-play"
  },
  {
    "id": "castel-the-skyblaster-musketeer",
    "name": "Castel, the Skyblaster Musketeer",
    "konamiId": 11263,
    "passcode": 82633039,
    "cardType": "monster",
    "officialText": "2 Level 4 monsters\nYou can detach 1 material from this card, then target 1 face-up monster on the field; change it to face-down Defense Position. You can detach 2 materials from this card, then target 1 other face-up card on the field; shuffle it into the Deck. You can only use 1 \"Castel, the Skyblaster Musketeer\" effect per turn, and only once that turn.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=11263",
    "decks": [
      "owned-current"
    ],
    "monsterKind": "xyz",
    "attribute": "WIND",
    "monsterType": "Winged Beast",
    "atk": 2000,
    "def": 1500,
    "rank": 4,
    "materials": "2 Level 4 monsters"
  },
  {
    "id": "dark-hole",
    "name": "Dark Hole",
    "konamiId": 4342,
    "passcode": 53129443,
    "cardType": "spell",
    "officialText": "Destroy all monsters on the field.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=4342",
    "decks": [
      "owned-current"
    ],
    "spellKind": "normal"
  },
  {
    "id": "divine-arsenal-aa-zeus-sky-thunder",
    "name": "Divine Arsenal AA-ZEUS - Sky Thunder",
    "konamiId": 15524,
    "passcode": 90448279,
    "cardType": "monster",
    "officialText": "2 Level 12 monsters\r\nOnce per turn, if an Xyz Monster battled this turn, you can also Xyz Summon \"Divine Arsenal AA-ZEUS - Sky Thunder\" by using 1 Xyz Monster you control as material. (Transfer its materials to this card.) (Quick Effect): You can detach 2 materials from this card; send all other cards from the field to the GY. Once per turn, if another card(s) you control is destroyed by battle or an opponent's card effect: You can attach 1 card from your hand, Deck, or Extra Deck to this card as material.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=15524",
    "decks": [
      "owned-current"
    ],
    "monsterKind": "xyz",
    "attribute": "LIGHT",
    "monsterType": "Machine",
    "atk": 3000,
    "def": 3000,
    "rank": 12,
    "materials": "2 Level 12 monsters"
  },
  {
    "id": "eldlich-the-golden-lord",
    "name": "Eldlich the Golden Lord",
    "konamiId": 15123,
    "passcode": 95440946,
    "cardType": "monster",
    "officialText": "You can send this card and 1 Spell/Trap from your hand to the GY, then target 1 card on the field; send it to the GY. If this card is in your GY: You can send 1 Spell/Trap you control to the GY; add this card to your hand, then you can Special Summon 1 Zombie monster from your hand, and if you do, until the end of your opponent's turn, it gains 1000 ATK/DEF and cannot be destroyed by card effects. You can only use each effect of \"Eldlich the Golden Lord\" once per turn.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=15123",
    "decks": [
      "owned-current"
    ],
    "monsterKind": "effect",
    "attribute": "LIGHT",
    "monsterType": "Zombie",
    "atk": 2500,
    "def": 2800,
    "level": 10
  },
  {
    "id": "gil-garth",
    "name": "Gil Garth",
    "konamiId": 5491,
    "passcode": 38445524,
    "cardType": "monster",
    "officialText": "This steel-armored terror machine ruthlessly strikes down enemies with its giant katana.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=5491",
    "decks": [
      "owned-current"
    ],
    "monsterKind": "normal",
    "attribute": "DARK",
    "monsterType": "Fiend",
    "atk": 1800,
    "def": 1200,
    "level": 4
  },
  {
    "id": "paleozoic-olenoides",
    "name": "Paleozoic Olenoides",
    "konamiId": 12082,
    "passcode": 35035481,
    "cardType": "trap",
    "officialText": "Target 1 Spell/Trap Card on the field; destroy it. Once per Chain, when a Trap Card is activated while this card is in your Graveyard: Special Summon this card as a Normal Monster (Aqua-Type/WATER/Level 2/ATK 1200/DEF 0). (This card is NOT treated as a Trap Card.) If Summoned this way, this card is unaffected by monster effects, also banish it when it leaves the field.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=12082",
    "decks": [
      "owned-current"
    ],
    "trapKind": "normal"
  },
  {
    "id": "primite-roar",
    "name": "Primite Roar",
    "konamiId": 20535,
    "passcode": 92501449,
    "cardType": "spell",
    "officialText": "Pay 2000 LP, then declare 1 Normal Monster Card name; the declared Normal Monsters and \"Primite\" monsters you control cannot be destroyed by battle (until the end of your opponent's turn), then if you control no monsters, you can Special Summon 1 declared Normal Monster from your Deck in Defense Position. If your opponent Normal Summons a monster: You can banish this card from your GY, then target 1 Normal Monster you control or in your GY; banish 1 monster from the field with less ATK than that monster.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=20535",
    "decks": [
      "owned-current"
    ],
    "spellKind": "quick-play"
  },
  {
    "id": "statue-of-anguish-pattern",
    "name": "Statue of Anguish Pattern",
    "konamiId": 11753,
    "passcode": 23626223,
    "cardType": "trap",
    "officialText": "Special Summon this card as an Effect Monster (Rock-Type/EARTH/Level 7/ATK 0/DEF 2500). (This card is also still a Trap Card.) If Summoned this way, this card cannot be targeted by an opponent's card effects while you control another Trap Card that is a monster. If a card is Special Summoned from your Spell & Trap Zone to the Monster Zone while this card is a monster: You can target 1 card on the field; destroy it.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=11753",
    "decks": [
      "owned-current"
    ],
    "trapKind": "continuous",
    "trapMonster": {
      "kind": "effect",
      "race": "Rock",
      "attribute": "EARTH",
      "level": 7,
      "atk": 0,
      "def": 2500
    }
  },
  {
    "id": "the-black-goat-laughs",
    "name": "The Black Goat Laughs",
    "konamiId": 19533,
    "passcode": 49299410,
    "cardType": "trap",
    "officialText": "Declare 1 Monster Card name; this turn, neither player can Special Summon monsters with that original name, except from the GY. You can banish this card from the GY, then declare 1 Monster Card name; this turn, neither player can activate the effects of monsters on the field with that original name. You can only use 1 \"The Black Goat Laughs\" effect per turn, and only once that turn.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=19533",
    "decks": [
      "owned-current"
    ],
    "trapKind": "normal"
  },
  {
    "id": "torrential-tribute",
    "name": "Torrential Tribute",
    "konamiId": 5114,
    "passcode": 53582587,
    "cardType": "trap",
    "officialText": "When a monster(s) is Summoned: Destroy all monsters on the field.",
    "textSource": "https://www.db.yugioh-card.com/yugiohdb/card_search.action?ope=2&request_locale=en&cid=5114",
    "decks": [
      "owned-current"
    ],
    "trapKind": "normal"
  }
];
