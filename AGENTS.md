# móda delivery team

For cross-platform implementation work, use the product_owner, web, ios and android agents. Rotate roles when concurrency is limited. Start with product_owner acceptance criteria and return the integrated work to product_owner for testing and the release decision. Record decisions and evidence in QUALITY.md. A blocked platform stays open.

## Shared experience

All three apps use drape.html for screens, typography, lavender palette, spacing, icons, state and wardrobe rules. Build preview.html with python3 build.py before packaging. Never edit the generated file directly. The web owner maintains this shared source. Mobile owners handle platform integration and report shared changes to web. Keep screen order, controls, terminology and accessibility consistent. Allow differences for system photo pickers, permissions, safe areas and native navigation.

Test feature changes at phone and desktop widths. Check the same outfit, event, favourite and report scenarios on each platform. Make unsupported integrations visible. Never represent a mock or an untested build as production ready. Do not publish or sign releases without authorization.

## Migration milestone 1

The approved migration plan lives in docs/migration-plan.md. The original paths above remain authoritative for existing users. Develop the staging clients in apps/web and apps/mobile. Both consume packages/design, packages/api-client and packages/domain. Keep mobile screens shared across iOS and Android. The integration lead owns services/api and compatibility with existing storage. Never run staging writes against the live database. Require the product owner's evidence in QUALITY.md before cutover.
