## MODIFIED Requirements

### Requirement: The unscoped Goals page shows no project fits

The unscoped Goals page (`/plan/goals` without `?project=`) and untargeted project scopes SHALL show no project's deadline fit, header or divider. Season fit behaves there as `goal-season-fit` defines, whose Next Legendary Event option reuses this capability's labels, accents and dividers for a run that belongs to no project.

#### Scenario: Unscoped list

- **WHEN** the user opens `/plan/goals` with Season fit Off
- **THEN** no fit label, accent, header or divider renders
