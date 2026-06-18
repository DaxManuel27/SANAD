"use client";

import { User } from "@supabase/supabase-js";
import dynamic from "next/dynamic";

const PatientDashboard = dynamic(
  () => import("@/components/sanad/PatientDashboard"),
  { ssr: false }
);

const CaregiverPortal = dynamic(
  () => import("@/components/sanad/CaregiverPortal"),
  { ssr: false }
);

const CharityPortal = dynamic(
  () => import("@/components/sanad/CharityPortal"),
  { ssr: false }
);

interface DashboardClientProps {
  user: User;
  profile: any;
  cases: any[];
  allCases?: any[];
  myPatients?: any[];
  messages: any[];
  activities: any[];
  userRole: string;
  caregiverProfile?: any;
  earnings?: any[];
  prescriptions?: any[];
  labSchedules?: any[];
  documents?: any[];
  hasAccess?: boolean;
}

export default function DashboardClient({
  user,
  profile,
  cases,
  allCases = [],
  myPatients = [],
  messages,
  activities,
  userRole,
  caregiverProfile,
  earnings = [],
  prescriptions = [],
  labSchedules = [],
  documents = [],
  hasAccess = false,
}: DashboardClientProps) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-cyan-50">
      {userRole === "patient" && (
        <PatientDashboard
          user={user}
          profile={profile}
          cases={cases}
          messages={messages}
          activities={activities}
          prescriptions={prescriptions}
          labSchedules={labSchedules}
          documents={documents}
          hasAccess={hasAccess}
        />
      )}
      {userRole === "caregiver" && (
        <CaregiverPortal
          user={user}
          profile={profile}
          assignedCases={cases}
          availableCases={[]}
          caregiverProfile={caregiverProfile}
          earnings={earnings}
        />
      )}
      {userRole === "charity" && (
        <CharityPortal
          user={user}
          profile={profile}
          allCases={allCases}
          myPatients={myPatients}
        />
      )}
    </div>
  );
}
