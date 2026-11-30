# Frontend source structure

- `components/ui`: reusable, domain-neutral UI primitives.
- `features`: feature-owned pages, components, API helpers, and styles.
- `layout`: application shell and navigation.
- `integration`: backend DTOs, payloads, route names, and UI-model adapters; it contains no live API wiring.
- `context`: global application state and providers.
- `services`: backend and mock service adapters.
- `styles`: Tailwind entry point, design tokens, reusable component styles, typography normalization, and application styles.
- `types`, `utils`, `mocks`: shared domain types, pure helpers, and fixture data.

Customize colors, font families, the type scale, control height, and radii in `styles/theme.css`. Add new UI primitives to `components/ui` and style them in `styles/ui.css`. Keep feature-specific components and styles inside their feature folder.
