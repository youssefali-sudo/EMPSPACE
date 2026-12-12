import React, { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from "react-native";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "../lib/supabase";

const palette = { bg:"#080D1B", panel:"#111A2D", line:"#24324C", text:"#F4F7FF", muted:"#91A0BA", blue:"#3987FF", cyan:"#19D4E8" };

export function AuthGate({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => listener.subscription.unsubscribe();
  }, []);

  const submit = async () => {
    if (!supabase) return;
    if (!email.trim() || password.length < 8) {
      Alert.alert("راجع البيانات", "اكتب البريد الإلكتروني وكلمة مرور من 8 أحرف على الأقل.");
      return;
    }
    if (mode === "signup" && (!displayName.trim() || !/^[a-zA-Z0-9_]{3,24}$/.test(username.trim()))) {
      Alert.alert("راجع بيانات الحساب", "اكتب اسمك واسم مستخدم من 3 إلى 24 حرفًا إنجليزيًا أو رقمًا أو _.");
      return;
    }
    setBusy(true);
    const result = mode === "login"
      ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
      : await supabase.auth.signUp({ email: email.trim(), password, options: { data: { display_name: displayName.trim(), username: username.trim() } } });
    setBusy(false);
    if (result.error) Alert.alert("تعذر إكمال العملية", result.error.message);
    else if (mode === "signup" && !result.data.session) Alert.alert("تحقق من بريدك", "أرسلنا رسالة تأكيد إلى بريدك الإلكتروني.");
  };

  if (loading) return <SafeAreaView style={styles.center}><ActivityIndicator color={palette.cyan} size="large"/></SafeAreaView>;
  if (!isSupabaseConfigured || !supabase) return <SafeAreaView style={styles.center}><Text style={styles.logo}>EMP SPACE</Text><Text style={styles.title}>إعداد الاتصال مطلوب</Text><Text style={styles.info}>أضف رابط مشروع EMP Space ومفتاحه العام في ملف .env ثم أعد تشغيل التطبيق. لا تستخدم Service Role Key هنا.</Text></SafeAreaView>;
  if (session) return <>{children}</>;

  return <SafeAreaView style={styles.safe}>
    <KeyboardAvoidingView style={styles.center} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={styles.card}>
        <Text style={styles.logo}>EMP <Text style={{color:palette.cyan}}>SPACE</Text></Text>
        <Text style={styles.title}>{mode === "login" ? "مرحبًا بعودتك" : "أنشئ حسابك"}</Text>
        <Text style={styles.info}>مساحتك الرقمية المستقلة</Text>
        {mode === "signup" && <>
          <TextInput value={displayName} onChangeText={setDisplayName} placeholder="الاسم الظاهر" placeholderTextColor={palette.muted} style={styles.input}/>
          <TextInput value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="اسم المستخدم بدون @" placeholderTextColor={palette.muted} style={styles.input}/>
        </>}
        <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="البريد الإلكتروني" placeholderTextColor={palette.muted} style={styles.input}/>
        <TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="كلمة المرور (8 أحرف على الأقل)" placeholderTextColor={palette.muted} style={styles.input}/>
        <Pressable onPress={submit} disabled={busy} style={styles.primary}>{busy ? <ActivityIndicator color="#fff"/> : <Text style={styles.primaryText}>{mode === "login" ? "تسجيل الدخول" : "إنشاء الحساب"}</Text>}</Pressable>
        <Pressable onPress={() => setMode(mode === "login" ? "signup" : "login")} style={styles.switch}><Text style={styles.switchText}>{mode === "login" ? "ليس لديك حساب؟ إنشاء حساب" : "لديك حساب بالفعل؟ تسجيل الدخول"}</Text></Pressable>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:palette.bg},
  center:{flex:1,backgroundColor:palette.bg,justifyContent:"center",padding:22},
  card:{backgroundColor:palette.panel,borderColor:palette.line,borderWidth:1,borderRadius:22,padding:22},
  logo:{fontSize:25,fontWeight:"900",color:palette.text,textAlign:"center",letterSpacing:1},
  title:{fontSize:21,fontWeight:"800",color:palette.text,textAlign:"center",marginTop:24},
  info:{fontSize:12,color:palette.muted,textAlign:"center",lineHeight:20,marginTop:8,marginBottom:20},
  input:{height:50,borderRadius:12,borderWidth:1,borderColor:palette.line,backgroundColor:"#0B1425",color:palette.text,paddingHorizontal:14,marginBottom:12,textAlign:"left"},
  primary:{height:50,borderRadius:13,backgroundColor:palette.blue,alignItems:"center",justifyContent:"center",marginTop:5},
  primaryText:{color:"#fff",fontWeight:"800",fontSize:14},
  switch:{padding:15,alignItems:"center"},
  switchText:{color:palette.cyan,fontSize:12,fontWeight:"700"}
});
