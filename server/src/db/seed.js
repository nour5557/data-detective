// Données de démonstration : 4 visites guidées du Musée des Réussites 2006-2046.
// Elles sont insérées automatiquement au premier démarrage.

const TOURS = [
  {
    code: 'VG-2046-01',
    title: 'Les inventions qui ont changé 2046',
    room: 'Salle 1 · Galerie des Inventions',
    theme: 'Inventions',
    starts_at: '2026-12-05T10:00:00',
    capacity: 20,
    bookings: [
      // Cas principal du défi : R003 est enregistrée deux fois (double envoi du formulaire)
      { reference: 'R001', visitor_name: 'Famille Martin', seats: 2, channel: 'site web', recorded_at: '2026-12-01T09:12:40' },
      { reference: 'R002', visitor_name: 'Club robotique Nguyen', seats: 3, channel: 'guichet', recorded_at: '2026-12-01T11:30:05' },
      { reference: 'R003', visitor_name: 'Amina Diallo', seats: 2, channel: 'site web', recorded_at: '2026-12-02T14:02:11' },
      { reference: 'R003', visitor_name: 'Amina Diallo', seats: 2, channel: 'site web', recorded_at: '2026-12-02T14:02:13' },
      { reference: 'R004', visitor_name: 'Lucas Bernard', seats: 1, channel: 'téléphone', recorded_at: '2026-12-03T16:45:00' },
    ],
  },
  {
    code: 'VG-2046-02',
    title: 'Énergies propres : 40 ans de transition',
    room: 'Salle 2 · Climat & Énergies',
    theme: 'Climat',
    starts_at: '2026-12-05T14:00:00',
    capacity: 15,
    bookings: [
      // Une valeur négative issue d'un ancien import de fichier
      { reference: 'R101', visitor_name: 'Lycée Jules Verne', seats: 4, channel: 'import CSV', recorded_at: '2026-11-28T08:00:00' },
      { reference: 'R102', visitor_name: 'Sofia Rossi', seats: 3, channel: 'site web', recorded_at: '2026-11-29T19:21:44' },
      { reference: 'R103', visitor_name: 'Association Les Curieux', seats: -2, channel: 'import CSV', recorded_at: '2026-11-28T08:00:00' },
    ],
  },
  {
    code: 'VG-2046-03',
    title: 'Médecine du futur : les grandes guérisons',
    room: 'Salle 3 · Santé & Vivant',
    theme: 'Santé',
    starts_at: '2026-12-06T11:00:00',
    capacity: 12,
    bookings: [
      // Données saines : aucune anomalie attendue
      { reference: 'R201', visitor_name: 'Chloé Petit', seats: 2, channel: 'site web', recorded_at: '2026-11-30T10:05:00' },
      { reference: 'R202', visitor_name: 'Famille Haddad', seats: 4, channel: 'guichet', recorded_at: '2026-12-01T15:40:00' },
      { reference: 'R203', visitor_name: 'Marc Lefèvre', seats: 3, channel: 'téléphone', recorded_at: '2026-12-02T09:00:00' },
    ],
  },
  {
    code: 'VG-2046-04',
    title: "L'humanité dans les étoiles",
    room: 'Salle 4 · Exploration spatiale',
    theme: 'Espace',
    starts_at: '2026-12-06T16:00:00',
    capacity: 10,
    bookings: [], // visite sans réservation : sert à montrer l'état vide
  },
];

export function seedDemoData(db) {
  const insertTour = db.prepare(`
    INSERT INTO tours (code, title, room, theme, starts_at, capacity)
    VALUES (@code, @title, @room, @theme, @starts_at, @capacity)
  `);
  const insertBooking = db.prepare(`
    INSERT INTO bookings (tour_id, reference, visitor_name, seats, channel, recorded_at)
    VALUES (@tour_id, @reference, @visitor_name, @seats, @channel, @recorded_at)
  `);

  const run = db.transaction(() => {
    for (const { bookings, ...tour } of TOURS) {
      const { lastInsertRowid } = insertTour.run(tour);
      for (const booking of bookings) insertBooking.run({ ...booking, tour_id: lastInsertRowid });
    }
  });
  run();
}
