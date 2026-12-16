## ADDED Requirements

### Requirement: Paid offer titles come from the game's shop views

The generator SHALL write an `offerTitles` namespace in English, German, Spanish and French mapping each real-money product id to the title the game's shop shows: the product's `locaKey` term, or else the `HeaderTerm` of the first view outside the home screen of the offers `shop/offers.json` gives the product. Slots SHALL be filled from the view's `Parameters` in the locale and markup dropped. A product whose English title keeps an unfilled slot SHALL be left out.

#### Scenario: Hero slot

- **WHEN** the namespace is generated from data-mines `v1.45.61.3235`
- **THEN** `realMoneyProduct_lhe_adventure_bundle_91` is "Zapspitta Quest Bundle" in English

#### Scenario: Runtime slot

- **WHEN** a product's title is "{[G_HRE_NAME]} Bundle", which only the running game fills
- **THEN** the product is absent from `offerTitles`

#### Scenario: Locale fallback

- **WHEN** a product's German term is missing or keeps an unfilled slot
- **THEN** its German title is the English title
