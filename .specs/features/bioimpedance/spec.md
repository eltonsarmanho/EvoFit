# Bioimpedance in the body measurement

**Status: approved by the owner on 2026-12-14** (collapsed section, separate field for skeletal muscle mass). Backend: `bioimpedance` in the private repository, which must be deployed before this is released.

- BIOA-01 The new and the edit form SHALL have "Bioimpedância (opcional)", closed when the form opens, after the four fields there already are.
- BIOA-02 WHEN opened THEN it SHALL offer fat mass, visceral fat, resting metabolism, skeletal muscle (%), skeletal muscle mass, BMI, fat free mass, bone mass and body water, each with its unit.
- BIOA-03 Each field SHALL accept a decimal comma or dot inside its range (the server's) and say what is wrong otherwise. An error in the closed section SHALL open it.
- BIOA-04 Only filled fields SHALL be sent. On edit, only changed ones, and an emptied one goes as `null`.
- BIOA-05 A BMI typed by the student SHALL be sent. WHEN the weight changes and the BMI was not touched THEN `bmi: null` SHALL go so the server recomputes it.

Out of scope: CSV import, charts and list rows of the new values.
