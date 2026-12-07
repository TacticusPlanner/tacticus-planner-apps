## ADDED Requirements

### Requirement: The Teams step names a team's depth on the synced roster

The Teams step counts each team's depth per plan run on that run's projected roster, which includes the ticked upgrades ready before the run, while the event board and the Teams tab read the synced roster. When the ticked upgrades deepen a team past its synced depth (the depth the user did not set), the team SHALL show one line under its run depths: "N with your roster today: the ticked upgrades add the rest", N being its depth on the synced roster for the first plan run they deepen it on.

#### Scenario: A ticked upgrade deepens a generated team

- **GIVEN** Lysander's 5 stars target with Snotflogga's Diamond III ticked, ready before run 2
- **WHEN** the Teams step shows "γ · No Bolter" at 14 of 18 battles
- **THEN** the team says "13 with your roster today: the ticked upgrades add the rest", matching the event board's battle 14 out of reach

#### Scenario: No line without a deeper plan depth

- **WHEN** a team's plan depth equals its synced depth, or the user set its depth
- **THEN** the team shows no such line

### Requirement: Spare and short figures name what they count

The Target step's "with your roster" figures count the synced roster with the plan's teams: "N points spare with your roster and the plan's teams" and "N points short with your roster and the plan's teams". Its upgrade figures count every recommended upgrade: "+N spare with every recommended upgrade" and "N points short with every recommended upgrade". The plan summary's spare counts the ticked upgrades and SHALL say so while any is ticked: "+N spare with the ticked upgrades" (else "+N spare").

#### Scenario: Ticked upgrades in the summary

- **GIVEN** the 5 stars card says "+394 spare with every recommended upgrade" and only the first of three upgrades is ticked
- **WHEN** the plan summary shows the target
- **THEN** it says "+224 spare with the ticked upgrades"
