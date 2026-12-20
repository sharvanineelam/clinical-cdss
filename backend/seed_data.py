"""Database seeding script with synthetic clinical demo data.

Run with: python seed_data.py
"""
import json
import logging
from datetime import datetime, date, timedelta
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import sync_engine, Base
from app.auth.security import hash_password
from app.models.user import User
from app.models.doctor import DoctorProfile
from app.models.patient import PatientProfile
from app.models.appointment import Appointment
from app.models.medical_history import MedicalHistory
from app.models.prescription import Prescription
from app.models.consultation import Consultation

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("seed_data")


def seed_database():
    """Seed system with default admin and synthetic demo clinical records."""
    logger.info("Initializing database tables if not already created...")
    Base.metadata.create_all(bind=sync_engine)

    with Session(sync_engine) as session:
        # 1. Admin User
        admin_email = "admin@cdss.local"
        admin = session.execute(select(User).where(User.email == admin_email)).scalar_one_or_none()
        if not admin:
            admin = User(
                email=admin_email,
                hashed_password=hash_password("Admin123!@#"),
                full_name="System Administrator (DEMO)",
                role="admin",
                is_active=True,
            )
            session.add(admin)
            session.flush()
            logger.info("Created Admin user: %s", admin_email)
        else:
            logger.info("Admin user already exists: %s", admin_email)

        # 2. Demo Doctors
        doctors_meta = [
            {
                "email": "dr.smith@cdss.local",
                "password": "Doctor123!@#",
                "full_name": "Dr. Alice Smith (DEMO)",
                "specialization": "Internal Medicine",
                "license_number": "MD-INTERNAL-101",
                "department": "Cardiology & Internal Medicine",
                "phone": "+1-555-0101",
                "bio": "Board certified Internist with expertise in chronic disease management and cardiovascular wellness.",
                "years_of_experience": 12,
            },
            {
                "email": "dr.jones@cdss.local",
                "password": "Doctor123!@#",
                "full_name": "Dr. Robert Jones (DEMO)",
                "specialization": "Pulmonology",
                "license_number": "MD-PULM-202",
                "department": "Respiratory Medicine",
                "phone": "+1-555-0102",
                "bio": "Pulmonologist specializing in asthma, COPD, and allergic airway diseases.",
                "years_of_experience": 8,
            },
        ]

        doctor_profiles = {}
        for d_info in doctors_meta:
            doc_user = session.execute(select(User).where(User.email == d_info["email"])).scalar_one_or_none()
            if not doc_user:
                doc_user = User(
                    email=d_info["email"],
                    hashed_password=hash_password(d_info["password"]),
                    full_name=d_info["full_name"],
                    role="doctor",
                    is_active=True,
                )
                session.add(doc_user)
                session.flush()

                doc_prof = DoctorProfile(
                    user_id=doc_user.id,
                    specialization=d_info["specialization"],
                    license_number=d_info["license_number"],
                    department=d_info["department"],
                    phone=d_info["phone"],
                    bio=d_info["bio"],
                    years_of_experience=d_info["years_of_experience"],
                )
                session.add(doc_prof)
                session.flush()
                doctor_profiles[d_info["email"]] = doc_prof
                logger.info("Created Doctor: %s (%s)", d_info["full_name"], d_info["email"])
            else:
                doc_prof = session.execute(
                    select(DoctorProfile).where(DoctorProfile.user_id == doc_user.id)
                ).scalar_one_or_none()
                doctor_profiles[d_info["email"]] = doc_prof
                logger.info("Doctor already exists: %s", d_info["email"])

        doc1 = doctor_profiles["dr.smith@cdss.local"]
        doc2 = doctor_profiles["dr.jones@cdss.local"]

        # 3. Demo Patients
        patients_meta = [
            {
                "email": "john.doe@cdss.local",
                "password": "Patient123!@#",
                "full_name": "John Doe (DEMO)",
                "dob": date(1980, 5, 15),
                "gender": "Male",
                "blood_group": "O+",
                "phone": "+1-555-0201",
                "address": "123 Elm St, Metropolis, NY",
                "allergies": "Penicillin (rash), Tree Nuts",
                "assigned_doctor_id": doc1.id if doc1 else None,
                "history": [
                    {
                        "condition_name": "Type 2 Diabetes Mellitus",
                        "diagnosis_date": date(2018, 4, 10),
                        "status": "chronic",
                        "treatment": "Metformin 500mg BID, dietary management",
                        "notes": "Last HbA1c 6.8%. Well managed.",
                    },
                    {
                        "condition_name": "Essential Hypertension",
                        "diagnosis_date": date(2020, 9, 14),
                        "status": "active",
                        "treatment": "Lisinopril 10mg daily",
                        "notes": "Target BP < 130/80 mmHg.",
                    },
                ],
            },
            {
                "email": "jane.roe@cdss.local",
                "password": "Patient123!@#",
                "full_name": "Jane Roe (DEMO)",
                "dob": date(1992, 11, 20),
                "gender": "Female",
                "blood_group": "A-",
                "phone": "+1-555-0202",
                "address": "456 Oak Ave, Metropolis, NY",
                "allergies": "Aspirin, Shellfish",
                "assigned_doctor_id": doc2.id if doc2 else None,
                "history": [
                    {
                        "condition_name": "Mild Persistent Asthma",
                        "diagnosis_date": date(2016, 2, 1),
                        "status": "chronic",
                        "treatment": "Fluticasone propionate inhaler, Albuterol rescue",
                        "notes": "Exacerbations typically triggered by cold air or pollen.",
                    }
                ],
            },
            {
                "email": "sam.taylor@cdss.local",
                "password": "Patient123!@#",
                "full_name": "Sam Taylor (DEMO)",
                "dob": date(1975, 3, 8),
                "gender": "Non-binary",
                "blood_group": "B+",
                "phone": "+1-555-0203",
                "address": "789 Pine Rd, Metropolis, NY",
                "allergies": "None known",
                "assigned_doctor_id": doc1.id if doc1 else None,
                "history": [
                    {
                        "condition_name": "Hyperlipidemia",
                        "diagnosis_date": date(2021, 6, 22),
                        "status": "active",
                        "treatment": "Atorvastatin 20mg daily",
                        "notes": "LDL monitored annually.",
                    }
                ],
            },
        ]

        patient_profiles = {}
        for p_info in patients_meta:
            pat_user = session.execute(select(User).where(User.email == p_info["email"])).scalar_one_or_none()
            if not pat_user:
                pat_user = User(
                    email=p_info["email"],
                    hashed_password=hash_password(p_info["password"]),
                    full_name=p_info["full_name"],
                    role="patient",
                    is_active=True,
                )
                session.add(pat_user)
                session.flush()

                pat_prof = PatientProfile(
                    user_id=pat_user.id,
                    date_of_birth=p_info["dob"],
                    gender=p_info["gender"],
                    blood_group=p_info["blood_group"],
                    phone=p_info["phone"],
                    address=p_info["address"],
                    allergies=p_info["allergies"],
                    assigned_doctor_id=p_info["assigned_doctor_id"],
                )
                session.add(pat_prof)
                session.flush()

                # Add medical history
                for h in p_info["history"]:
                    hist = MedicalHistory(
                        patient_id=pat_prof.id,
                        condition_name=h["condition_name"],
                        diagnosis_date=h["diagnosis_date"],
                        status=h["status"],
                        treatment=h["treatment"],
                        notes=h["notes"],
                    )
                    session.add(hist)

                session.flush()
                patient_profiles[p_info["email"]] = pat_prof
                logger.info("Created Patient: %s with medical history", p_info["full_name"])
            else:
                pat_prof = session.execute(
                    select(PatientProfile).where(PatientProfile.user_id == pat_user.id)
                ).scalar_one_or_none()
                patient_profiles[p_info["email"]] = pat_prof
                logger.info("Patient already exists: %s", p_info["email"])

        pat1 = patient_profiles["john.doe@cdss.local"]
        pat2 = patient_profiles["jane.roe@cdss.local"]
        pat3 = patient_profiles["sam.taylor@cdss.local"]

        # 4. Sample Appointments
        now = datetime.now()
        appts = [
            {
                "patient_id": pat1.id,
                "doctor_id": doc1.id,
                "appointment_date": now + timedelta(days=3, hours=2),
                "status": "scheduled",
                "reason": "Routine 6-month diabetic review and medication renewal (DEMO)",
                "notes": "Patient reports blood glucose stable.",
            },
            {
                "patient_id": pat2.id,
                "doctor_id": doc2.id,
                "appointment_date": now + timedelta(days=5, hours=4),
                "status": "scheduled",
                "reason": "Follow-up evaluation for seasonal asthma exacerbation (DEMO)",
                "notes": "Check peak flow readings.",
            },
            {
                "patient_id": pat3.id,
                "doctor_id": doc1.id,
                "appointment_date": now - timedelta(days=10),
                "status": "completed",
                "reason": "Annual physical and lipid profile assessment (DEMO)",
                "notes": "Labs drawn; cholesterol levels normal on statin.",
            },
        ]
        for a_data in appts:
            existing_appt = session.execute(
                select(Appointment).where(
                    Appointment.patient_id == a_data["patient_id"],
                    Appointment.doctor_id == a_data["doctor_id"],
                    Appointment.reason == a_data["reason"],
                )
            ).scalar_one_or_none()
            if not existing_appt:
                session.add(Appointment(**a_data))
                logger.info("Added sample appointment for patient ID %s", a_data["patient_id"])

        # 5. Sample Prescriptions
        rx_entries = [
            {
                "patient_id": pat1.id,
                "doctor_id": doc1.id,
                "medications": json.dumps([
                    {"name": "Metformin HCl", "dosage": "500 mg", "frequency": "Twice daily with meals", "duration": "90 days"},
                    {"name": "Lisinopril", "dosage": "10 mg", "frequency": "Once daily morning", "duration": "90 days"},
                ]),
                "diagnosis": "Type 2 Diabetes Mellitus, Essential Hypertension",
                "notes": "Take with full glass of water. Monitor fasting blood sugars.",
                "is_active": True,
            },
            {
                "patient_id": pat2.id,
                "doctor_id": doc2.id,
                "medications": json.dumps([
                    {"name": "Albuterol Sulfate Inhalation Aerosol", "dosage": "90 mcg/actuation", "frequency": "1-2 puffs every 4-6 hours PRN shortness of breath", "duration": "30 days"},
                    {"name": "Fluticasone Propionate Inhalation Powder", "dosage": "110 mcg", "frequency": "1 inhalation twice daily", "duration": "60 days"},
                ]),
                "diagnosis": "Mild Persistent Asthma",
                "notes": "Rinse mouth thoroughly after steroid inhaler use.",
                "is_active": True,
            },
        ]
        for rx_data in rx_entries:
            existing_rx = session.execute(
                select(Prescription).where(
                    Prescription.patient_id == rx_data["patient_id"],
                    Prescription.doctor_id == rx_data["doctor_id"],
                    Prescription.diagnosis == rx_data["diagnosis"],
                )
            ).scalar_one_or_none()
            if not existing_rx:
                session.add(Prescription(**rx_data))
                logger.info("Added sample prescription for patient ID %s", rx_data["patient_id"])

        session.commit()
        logger.info("Synthetic demo dataset successfully seeded!")


if __name__ == "__main__":
    seed_database()
