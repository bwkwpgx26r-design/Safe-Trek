# Plattform-Grenzen (iOS und Android)

- **Keine automatische Alarmierung im MVP.** iOS erlaubt Apps keine Anrufe oder SMS ohne Nutzeraktion. `tel:112` öffnet nur den Wählbildschirm, der Nutzer bestätigt selbst. Android könnte technisch mehr, das ist aber rechtlich und in den Store-Richtlinien heikel und bewusst ausgeschlossen.
- **Kein Hintergrund-Standort im MVP.** Der Standort wird nur im Vordergrund abgefragt (Notfall-Screen, später Unterwegs-Modus). Pausen-, Umkehr- und Rückkehr-Erinnerungen werden als lokale Benachrichtigungen vorab geplant und funktionieren auch bei gesperrtem Bildschirm.
- **Standort offline:** GPS funktioniert ohne Mobilfunk. Die erste Ortung kann ohne Netz länger dauern. Die App zeigt zuerst die letzte bekannte Position und aktualisiert dann.
- **SOS EU ALP:** Ein öffentliches URL-Schema zum direkten Öffnen ist nicht dokumentiert. Die App öffnet die Store-Seite, dort steht „Öffnen“, wenn die App installiert ist.
- **Expo Go:** Läuft für die aktuellen Screens. Verschlüsselte Datenbank (SQLCipher), Karten (MapLibre) und Abos (RevenueCat) brauchen einen Development Build.
