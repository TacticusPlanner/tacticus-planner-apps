## MODIFIED Requirements

### Requirement: Installing the app is a declared event

The client SHALL report `app_install_guide_opened` (source `homeCard`, `accountMenu` or `search`, the install platform, and whether the browser offered its prompt) when the install guide opens, `app_install_prompt_answered` (source and `accepted` or `dismissed`) when the browser's install prompt is answered, and `app_install_card_dismissed` (the install platform) when the user dismisses the Home install banner before installing.

#### Scenario: Installing from Home

- **WHEN** an identified user taps Install on the Home banner and accepts the browser's prompt
- **THEN** `app_install_prompt_answered` is reported with source `homeCard` and outcome `accepted`

#### Scenario: Installing from search

- **WHEN** an identified user chooses Install app in navigation search
- **THEN** `app_install_guide_opened` is reported with source `search`, and a prompt answered from that guide is reported with source `search`
