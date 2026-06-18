import { Tabs } from "expo-router";
import { FileText, MessageSquare, Pill, User, FolderOpen } from "lucide-react-native";
import { useT } from "@/lib/i18n";

export default function TabsLayout() {
  const { t } = useT();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: "#1d4ed8",
        tabBarInactiveTintColor: "#94a3b8",
        tabBarStyle: {
          backgroundColor: "#ffffff",
          borderTopColor: "#e2e8f0",
          paddingBottom: 4,
          height: 60,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
        headerStyle: { backgroundColor: "#1d4ed8" },
        headerTintColor: "#fff",
        headerTitleStyle: { fontWeight: "700" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("tabs.cases"),
          tabBarIcon: ({ color, size }) => <FileText color={color} size={size} />,
          headerTitle: t("tabs.myCases"),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: t("tabs.messages"),
          tabBarIcon: ({ color, size }) => <MessageSquare color={color} size={size} />,
          headerTitle: t("tabs.messages"),
        }}
      />
      <Tabs.Screen
        name="medications"
        options={{
          title: t("tabs.medications"),
          tabBarIcon: ({ color, size }) => <Pill color={color} size={size} />,
          headerTitle: t("tabs.medsLabs"),
        }}
      />
      <Tabs.Screen
        name="documents"
        options={{
          title: t("tabs.documents"),
          tabBarIcon: ({ color, size }) => <FolderOpen color={color} size={size} />,
          headerTitle: t("tabs.myDocuments"),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("tabs.profile"),
          tabBarIcon: ({ color, size }) => <User color={color} size={size} />,
          headerTitle: t("tabs.myProfile"),
        }}
      />
    </Tabs>
  );
}
