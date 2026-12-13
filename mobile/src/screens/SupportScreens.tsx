// Support: the customer's tickets and opening a new one, then one ticket
// with its messages, a reply box, and Mark solved. Staff answer on the
// website. testIDs as on the website's support pages
// (web/src/pages/SupportPage.tsx, TicketPage.tsx).

// React's state, the phone's parts, navigation, and the icons.
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  CircleCheckBig,
  LifeBuoy,
  MessageCirclePlus,
  Reply,
} from "lucide-react-native";
// The bank's calls, the loader, dates, the shared parts, the look.
import { BankError } from "../api";
import {
  getTicket,
  listTickets,
  openTicket,
  replyToTicket,
  solveTicket,
} from "../supportApi";
import { useLoad } from "../useLoad";
import { longDay } from "../money";
import {
  Button,
  Empty,
  ErrorText,
  Field,
  Header,
  Loading,
  Row,
  Screen,
  Section,
  text,
} from "../components/ui";
import { colors, fonts } from "../theme";
import type { MoreStack } from "../navigation";

// A ticket's status in words.
const STATUS: Record<string, string> = {
  open: "Waiting for staff",
  answered: "Answered",
  solved: "Solved",
};

export function SupportScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStack>>();
  const { data, error, refreshing, pull, reload } = useLoad(listTickets);
  // The new ticket being typed, and its problem.
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // Open it, then show it.
  async function open() {
    setBusy(true);
    setProblem(null);
    try {
      const { ticket } = await openTicket({
        subject: subject.trim(),
        body: body.trim(),
      });
      setSubject("");
      setBody("");
      await reload();
      navigation.navigate("Ticket", { ticketId: ticket.id });
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="support-page"
      header={<Header title="Support" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="support-error" message={error} />
      {/* The customer's tickets. */}
      <Section>Your questions</Section>
      {!data ? (
        <Loading testID="support-loading" />
      ) : data.tickets.length === 0 ? (
        <Empty
          testID="support-empty"
          icon={LifeBuoy}
          title="No questions yet"
          text="Ask below; staff answer here."
        />
      ) : (
        data.tickets.map((t) => (
          <Row
            key={t.id}
            testID={`ticket-row-${t.id}`}
            icon={LifeBuoy}
            title={t.subject}
            subtitle={`${STATUS[t.status]} · ${longDay(t.updatedAt)}`}
            chevron
            onPress={() => navigation.navigate("Ticket", { ticketId: t.id })}
          />
        ))
      )}

      {/* Ask a new question. */}
      <Section>Ask a question</Section>
      <Field
        testID="support-subject"
        label="Subject"
        value={subject}
        onChangeText={setSubject}
        placeholder="A transfer shows twice"
        maxLength={120}
      />
      <Field
        testID="support-body"
        label="What happened"
        value={body}
        onChangeText={setBody}
        multiline
        style={styles.box}
        placeholder="Tell us what you saw"
      />
      <ErrorText testID="support-form-error" message={problem} />
      <Button
        testID="support-submit"
        title="Send to support"
        icon={MessageCirclePlus}
        busy={busy}
        onPress={open}
      />
    </Screen>
  );
}

export function TicketScreen() {
  const navigation = useNavigation();
  const { ticketId } = useRoute<RouteProp<MoreStack, "Ticket">>().params;
  const { data, setData, error, refreshing, pull } = useLoad(() =>
    getTicket(ticketId),
  );
  // The reply being typed, and its problem.
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Send the reply; the answer is the ticket with it.
  async function send() {
    setBusy("reply");
    setProblem(null);
    try {
      setData(await replyToTicket(ticketId, reply.trim()));
      setReply("");
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(null);
    }
  }

  // Mark it solved.
  async function solve() {
    if (!data) return;
    setBusy("solve");
    try {
      const { ticket } = await solveTicket(ticketId);
      setData({ ...data, ticket });
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(null);
    }
  }

  const ticket = data?.ticket;
  return (
    <Screen
      testID="ticket-page"
      header={
        <Header
          title={ticket?.subject ?? "Question"}
          onBack={() => navigation.goBack()}
        />
      }
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="ticket-error" message={error} />
      {!data || !ticket ? (
        <Loading testID="ticket-loading" />
      ) : (
        <>
          <Text style={text.small} testID="ticket-status">
            {STATUS[ticket.status]}
          </Text>
          {/* The conversation, staff on the left, the customer on the right. */}
          {data.messages.map((m) => (
            <View
              key={m.id}
              testID={`ticket-message-${m.id}`}
              style={[styles.bubble, m.fromStaff ? styles.staff : styles.mine]}
            >
              <Text style={styles.author}>
                {m.fromStaff ? `${m.authorName} (support)` : "You"} ·{" "}
                {longDay(m.createdAt)}
              </Text>
              <Text style={styles.body}>{m.body}</Text>
            </View>
          ))}

          {/* Reply, or mark it solved. */}
          {ticket.status !== "solved" ? (
            <>
              <Field
                testID="ticket-reply"
                label="Reply"
                value={reply}
                onChangeText={setReply}
                multiline
                style={styles.box}
              />
              <ErrorText testID="ticket-reply-error" message={problem} />
              <Button
                testID="ticket-send"
                title="Send reply"
                icon={Reply}
                busy={busy === "reply"}
                onPress={send}
              />
              <Button
                testID="ticket-solve"
                title="Mark solved"
                kind="ghost"
                icon={CircleCheckBig}
                busy={busy === "solve"}
                onPress={solve}
              />
            </>
          ) : (
            <Text style={[text.lead, styles.solved]} testID="ticket-solved">
              Solved. Ask a new question from Support if something else comes
              up.
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}

// The message bubbles and the bigger text boxes.
const styles = StyleSheet.create({
  box: { minHeight: 110, textAlignVertical: "top", paddingTop: 12 },
  bubble: { borderRadius: 14, padding: 12, marginTop: 10, maxWidth: "88%" },
  staff: { backgroundColor: colors.surfaceSolid, alignSelf: "flex-start" },
  mine: { backgroundColor: colors.violetTint, alignSelf: "flex-end" },
  author: {
    color: colors.text3,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginBottom: 4,
  },
  body: { color: colors.text, fontFamily: fonts.regular, fontSize: 15 },
  solved: { marginTop: 18 },
});
