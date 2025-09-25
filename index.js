const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

// -----------------------------
// Authentication wrapper
// -----------------------------
async function withAuth(handler, req, res) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  const idToken = authHeader.split("Bearer ")[1];
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    req.user = decodedToken;
    return handler(req, res);
  } catch (err) {
    console.error("Auth error:", err);
    return res.status(401).json({ error: "Unauthorized" });
  }
}

// -----------------------------
// Announcements
// -----------------------------
exports.getAnnouncements = functions.https.onRequest((req, res) =>
  withAuth(async (req, res) => {
    try {
      const snapshot = await db.collection("announcements").orderBy("createdAt", "desc").get();
      const announcements = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json({ announcements });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to fetch announcements." });
    }
  }, req, res)
);

exports.createAnnouncement = functions.https.onRequest((req, res) =>
  withAuth(async (req, res) => {
    if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
    const { message } = req.body;
    if (!message) return res.status(400).json({ error: "Message is required." });

    try {
      const docRef = await db.collection("announcements").add({
        message,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        adminId: req.user.uid
      });
      res.json({ success: true, id: docRef.id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to create announcement." });
    }
  }, req, res)
);

// -----------------------------
// Certificates
// -----------------------------
exports.getCertificates = functions.https.onRequest((req, res) =>
  withAuth(async (req, res) => {
    try {
      const snapshot = await db.collection("certificates").get();
      const certificates = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json({ certificates });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to fetch certificates." });
    }
  }, req, res)
);

exports.createCertificate = functions.https.onRequest((req, res) =>
  withAuth(async (req, res) => {
    if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
    const { studentId, studentName, diagnosis, consultationDate, fileURL } = req.body;
    if (!studentId || !studentName || !diagnosis || !consultationDate) {
      return res.status(400).json({ error: "Missing required fields." });
    }

    try {
      const docRef = await db.collection("certificates").add({
        studentId,
        studentName,
        diagnosis,
        consultationDate: admin.firestore.Timestamp.fromDate(new Date(consultationDate)),
        fileURL: fileURL || null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        adminId: req.user.uid
      });
      res.json({ success: true, id: docRef.id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to create certificate." });
    }
  }, req, res)
);

// -----------------------------
// Appointments
// -----------------------------
exports.getAppointments = functions.https.onRequest((req, res) =>
  withAuth(async (req, res) => {
    try {
      const snapshot = await db.collection("appointments").get();
      const appointments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      res.json({ appointments });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to fetch appointments." });
    }
  }, req, res)
);

exports.updateAppointment = functions.https.onRequest((req, res) =>
  withAuth(async (req, res) => {
    if (req.method !== "POST") return res.status(405).send("Method Not Allowed");
    const { appointmentId, status } = req.body;
    if (!appointmentId || !status) return res.status(400).json({ error: "Missing fields." });

    try {
      await db.collection("appointments").doc(appointmentId).update({ status });
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to update appointment." });
    }
  }, req, res)
);

exports.deleteAppointment = functions.https.onRequest((req, res) =>
  withAuth(async (req, res) => {
    if (req.method !== "DELETE") return res.status(405).send("Method Not Allowed");
    const { appointmentId } = req.body;
    if (!appointmentId) return res.status(400).json({ error: "Missing appointmentId." });

    try {
      await db.collection("appointments").doc(appointmentId).delete();
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Failed to delete appointment." });
    }
  }, req, res)
);
