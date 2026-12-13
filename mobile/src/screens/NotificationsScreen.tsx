// Notifications: each one with a dot while unread; tapping one marks it read,
// and Mark all as read clears the dots. testIDs as on the website's
// notifications page (web/src/pages/NotificationsPage.tsx).

// The phone's parts, navigation, and the icons.
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { BellOff, MessagesSquare, Sparkles } from "lucide-react-native";
// The bank's calls, the loader, the shared parts, and the colours.
import { listNotifications, markAllRead, markRead } from "../api";
import { useLoad } from "../useLoad";
import {
  Button,
  Empty,
  ErrorText,
  Header,
  Loading,
  Row,
  Screen,
} from "../components/ui";
import { colors } from "../theme";

export function NotificationsScreen() {
  const navigation = useNavigation();
  const { data, setData, error, refreshing, pull, reload } =
    useLoad(listNotifications);

  // Tap: mark it read at the bank, and take its dot off at once.
  async function open(id: string) {
    if (data) {
      setData({
        ...data,
        notifications: data.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n,
        ),
      });
    }
    await markRead(id);
    void reload();
  }

  return (
    <Screen
      testID="notifications-page"
      header={
        <Header title="Notifications" onBack={() => navigation.goBack()} />
      }
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="notifications-error" message={error} />
      {!data ? (
        <Loading testID="notifications-loading" />
      ) : data.notifications.length === 0 ? (
        <Empty
          testID="notifications-empty"
          icon={BellOff}
          title="No notifications"
          text="Money in, answers from support and news show here."
        />
      ) : (
        <>
          {data.notifications.map((n) => (
            <Row
              key={n.id}
              testID={`notification-${n.id}`}
              icon={n.kind === "welcome" ? Sparkles : MessagesSquare}
              title={n.title}
              subtitle={n.body}
              onPress={() => void open(n.id)}
              accessibilityLabel={`${n.title}${n.read ? "" : ", unread"}`}
              right={
                n.read ? null : (
                  <View
                    style={styles.dot}
                    testID={`notification-unread-${n.id}`}
                  />
                )
              }
            />
          ))}
          <Button
            testID="notifications-mark-all"
            title="Mark all as read"
            kind="ghost"
            disabled={data.unread === 0}
            onPress={async () => {
              await markAllRead();
              void reload();
            }}
          />
        </>
      )}
    </Screen>
  );
}

// The unread dot.
const styles = StyleSheet.create({
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.cyan },
});
