# Body composition figure

**Status: approved by the owner on 2026-12-14** after the prototype. App only: it reads what the server already returns.

- BFIG-01 WHEN there is a measurement with body fat, visceral fat, skeletal muscle or body water THEN the Corpo view SHALL show "Composição corporal" from the newest one, with its date.
- BFIG-02 The figure SHALL follow the measurement: width from the BMI, waist and fat layer from the body fat, muscle shapes from the skeletal muscle, outline from the sex of the profile. A missing value SHALL leave its part neutral. Both sides are equal: the measurement has no value per limb.
- BFIG-03 The views Gordura, Músculo and Água SHALL be offered only when the measurement has their numbers.
- BFIG-04 Body fat, skeletal muscle, visceral fat and BMI SHALL be classified in words with the published ranges, by sex and by the age on the date of the measurement. WHEN the range does not apply (age unknown, under 18, over 80 for the OMRON ranges, sex not male or female where the range is split) THEN only the number SHALL show. Body water and bone mass SHALL never be classified: the manual classifies them without printing the limits.
- BFIG-05 WHEN weight, fat and skeletal muscle are known and add up to no more than the weight THEN the weight SHALL be split into fat, skeletal muscle, bone and the rest, each in kg.
- BFIG-06 Every number SHALL have its unit, and nothing SHALL be told by color alone. The screen reader SHALL get the value and its band.
- BFIG-07 The card SHALL say it is an illustration and not a diagnosis, tell the student to see a doctor, explain how to read it and link its sources inside "Como ler" (App Store guideline 1.4.1).
- BFIG-08 WHEN the profile lacks sex or birth date THEN the card SHALL say where to fill them.
- BFIG-09 The Corpo view SHALL draw no chart: one card SHALL show the current weight, its change and trend and the latest body fat (with its date when older than the weight), and open the history screen. This replaces the chart of EVO-08 in that view.
- BFIG-10 The history screen SHALL show weight (kg) and body fat (%) over time on the same dates, each on its own scale, and the values of each measurement.

Out of scope: values per arm, trunk or leg, subcutaneous fat (the app does not record them), comparing two measurements in the figure.
