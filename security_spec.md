# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Submissions (`/submissions/{submissionId}`)**:
   - Pengunjung publik dapat mengirim (`create`) pengajuan baru **hanya** jika seluruh field wajib terpenuhi, tidak ada shadow field (`hasOnly`), `status` wajib `"Menunggu QC"`, `adminNotes` wajib `""`, serta `createdAt == request.time` dan `updatedAt == request.time`.
   - Karena `submissions` mengandung PII (nomor WhatsApp, nama PIC, alamat pemasangan), operasi `get`, `list`, `update`, dan `delete` **hanya** diizinkan untuk `isAdmin()` (email terverifikasi `fahminaufal53@gmail.com` atau terdaftar di koleksi `/admins/{uid}`).
   - Pada `update`, `createdAt` dan `referenceCode` bersifat immutable.
2. **Research Reports (`/research_reports/{reportId}`)**:
   - Hanya pengguna terautentikasi (`email_verified == true`) yang boleh menyimpan laporan dengan `createdByUid == request.auth.uid`.
   - Daftar laporan (`list`), pembacaan (`get`), dan penghapusan (`delete`) dibatasi ke pemilik (`resource.data.createdByUid == request.auth.uid`) atau `isAdmin()`.
3. **Users (`/users/{userId}`)**:
   - Tidak menyimpan field `role`/`isAdmin` yang bisa dimanipulasi klien.
   - Hanya pemilik (`request.auth.uid == userId`) atau `isAdmin()` yang dapat membaca/menulis dokumen profilnya sendiri.
4. **Admins (`/admins/{adminId}`)**:
   - Hanya admin terverifikasi yang boleh membaca/mengelola daftar admin.

## 2. The "Dirty Dozen" Malicious Payloads (Must Return PERMISSION_DENIED)
1. **Status Skip on Create**: `{ ...validSubmission, "status": "Terverifikasi" }`
2. **Shadow Field Injection**: `{ ...validSubmission, "isVerified": true }`
3. **Admin Notes Injection on Create**: `{ ...validSubmission, "adminNotes": "Bypassed QC" }`
4. **Forged Timestamp on Create**: `{ ...validSubmission, "createdAt": "2020-01-01T00:00:00Z" }`
5. **Poisoned Document ID**: `/submissions/` + 200-char random string or invalid chars (`$bad$id`).
6. **Oversized Address DoS**: `{ ...validSubmission, "installationAddress": "A".repeat(450) }`
7. **Invalid WhatsApp Format**: `{ ...validSubmission, "whatsappNumber": "abc-not-a-phone" }`
8. **Invalid Package Enum**: `{ ...validSubmission, "selectedPackage": "Paket Gratis Hacked" }`
9. **Unauthorized PII Read (List)**: Signed-in non-admin tries `getDocs(collection(db, "submissions"))`.
10. **Email Spoofing**: Token with `email: "fahminaufal53@gmail.com"` and `email_verified: false`.
11. **Report Ownership Spoof**: User A creates `research_reports` with `createdByUid: "user-b"`.
12. **Role Self-Elevation**: User writes `{ "displayName": "Hacker", "email": "x@y.com", "role": "admin" }` to `/users/{uid}`.
