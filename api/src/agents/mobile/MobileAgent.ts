// ============================================================
//   NeuraFix v1.0 — MobileAgent.ts
//   React Native (Expo) mobile app generate করে।
//   Web প্রজেক্টের API reuse করে — cross-platform।
//   Claude 3.5 Sonnet use করে — best for UI/mobile।
// ============================================================

import { llmRouter, LLMMessage, LLMRouter } from '../../engine/LLMRouter';
import { CodeFileManager, GeneratedFile } from '../../engine/CodeFileManager';
import { Task } from '../../engine/TaskRunner';
import { supabaseAdmin } from '../../lib/supabase';
import { v4 as uuidv4 } from 'uuid';

const SYSTEM_PROMPT = `You are the Mobile Agent of NeuraFix. Generate complete React Native (Expo) apps.

RULES:
1. Use Expo SDK 51+ with TypeScript
2. Use expo-router for navigation (file-based routing like Next.js)
3. Use NativeWind (Tailwind for React Native) for styling
4. Use @supabase/supabase-js for auth + database
5. Indian-optimized: Razorpay React Native SDK for payments
6. Smooth animations with react-native-reanimated
7. Bottom tab navigation with expo-router tabs

Generate:
- app/_layout.tsx (root layout with auth)
- app/(tabs)/_layout.tsx (tab navigation)
- app/(tabs)/index.tsx (home screen)
- Screen for each major feature
- components/ for reusable UI
- hooks/ for data fetching
- app.json (Expo config)
- package.json with correct deps

Respond ONLY with valid JSON array of files.`;

const EXPO_APP_JSON = (projectName: string) => JSON.stringify({
  expo: {
    name: projectName,
    slug: projectName.toLowerCase().replace(/\s+/g, '-'),
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'automatic',
    splash: { image: './assets/splash.png', resizeMode: 'contain', backgroundColor: '#1F4E8A' },
    assetBundlePatterns: ['**/*'],
    ios: { supportsTablet: true, bundleIdentifier: `com.neurafix.${projectName.toLowerCase().replace(/\s+/g, '')}` },
    android: {
      adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#1F4E8A' },
      package: `com.neurafix.${projectName.toLowerCase().replace(/\s+/g, '')}`,
    },
    web: { favicon: './assets/favicon.png' },
    plugins: ['expo-router'],
    scheme: projectName.toLowerCase().replace(/\s+/g, '-'),
    extra: { eas: { projectId: 'your-eas-project-id' } },
  },
}, null, 2);

const MOBILE_PACKAGE_JSON = (projectName: string) => JSON.stringify({
  name: projectName.toLowerCase().replace(/\s+/g, '-') + '-mobile',
  version: '1.0.0',
  main: 'expo-router/entry',
  scripts: {
    start: 'expo start',
    android: 'expo start --android',
    ios: 'expo start --ios',
    web: 'expo start --web',
    build: 'eas build',
  },
  dependencies: {
    'expo': '~51.0.0',
    'expo-router': '~3.5.0',
    'expo-status-bar': '~1.12.1',
    'react': '18.2.0',
    'react-native': '0.74.1',
    'nativewind': '^4.0.1',
    'tailwindcss': '^3.4.0',
    '@supabase/supabase-js': '^2.44.0',
    'react-native-reanimated': '~3.10.0',
    'react-native-gesture-handler': '~2.16.1',
    'react-native-safe-area-context': '4.10.1',
    '@react-native-async-storage/async-storage': '1.23.1',
    'react-native-url-polyfill': '^2.0.0',
    'expo-linear-gradient': '~13.0.2',
    'expo-image': '~1.12.9',
    '@expo/vector-icons': '^14.0.0',
  },
  devDependencies: {
    '@babel/core': '^7.24.0',
    '@types/react': '~18.2.79',
    'typescript': '^5.3.0',
  },
}, null, 2);

export class MobileAgent {

  async run(task: Task, projectId: string, userId: string): Promise<Record<string, any>> {
    const analysis = task.input.analysis || {};
    const context  = task.input._context || {};
    const prd      = context.product_manager || {};

    console.log(`[MobileAgent] Generating React Native app: ${analysis.project_name}`);

    const messages: LLMMessage[] = [{
      role: 'user',
      content: `Generate a complete React Native (Expo) mobile app for:

PROJECT: ${analysis.project_name}
TYPE: ${analysis.project_type}

CORE FEATURES:
${JSON.stringify(prd.core_features || analysis.features || [], null, 2)}

INDIAN FEATURES NEEDED:
- UPI/Razorpay payment: ${analysis.razorpay_needed ? 'YES' : 'NO'}
- WhatsApp notifications: ${analysis.whatsapp_needed ? 'YES' : 'NO'}

API BASE: process.env.EXPO_PUBLIC_API_URL (same backend as web version)
AUTH: Supabase auth with expo-secure-store

Generate ALL screens with:
- Beautiful dark/light theme support (NativeWind)
- Pull-to-refresh on data screens
- Loading skeletons
- Bottom sheet modals
- Toast notifications
- Proper TypeScript types`,
    }];

    const response    = await llmRouter.route('frontend_code', messages, SYSTEM_PROMPT);
    const creditsUsed = LLMRouter.calculateCredits(response.inputTokens, response.outputTokens);

    let files: GeneratedFile[] = [];
    try {
      const cleaned = response.content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const parsed  = JSON.parse(cleaned);
      files = parsed.map((f: any) => ({
        filePath: `mobile/${f.filePath || f.path}`,
        fileName: (f.filePath || f.path || 'file.tsx').split('/').pop()!,
        content:  f.content || '',
        language: CodeFileManager.detectLanguage(f.filePath || f.path || ''),
        fileType: (f.filePath || '').includes('components/') ? 'component' : 'page',
      }));
    } catch {
      files = this.generateFallbackApp(analysis.project_name || 'App');
    }

    // Always add config files
    files.push(
      {
        filePath: 'mobile/app.json',
        fileName: 'app.json',
        content:  EXPO_APP_JSON(analysis.project_name || 'NeuraFixApp'),
        language: 'json',
        fileType: 'config',
      },
      {
        filePath: 'mobile/package.json',
        fileName: 'package.json',
        content:  MOBILE_PACKAGE_JSON(analysis.project_name || 'app'),
        language: 'json',
        fileType: 'config',
      },
    );

    const fileManager = new CodeFileManager();
    await fileManager.saveFiles(projectId, uuidv4(), files);

    await supabaseAdmin.from('notifications').insert({
      user_id:  userId,
      type:     'build_complete',
      title:    '📱 Mobile App Generated!',
      message:  `React Native (Expo) app created for "${analysis.project_name}" — ${files.length} files.`,
      metadata: { project_id: projectId, platform: 'react-native' },
    });

    console.log(`[MobileAgent] ✅ ${files.length} files`);
    return {
      files_generated: files.length,
      platform: 'react-native-expo',
      _creditsUsed:  creditsUsed,
      _inputTokens:  response.inputTokens,
      _outputTokens: response.outputTokens,
      _model:        response.model,
    };
  }

  private generateFallbackApp(projectName: string): GeneratedFile[] {
    const safeSlug = projectName.replace(/\s+/g, '');
    return [
      {
        filePath: 'mobile/app/_layout.tsx',
        fileName: '_layout.tsx',
        content: `import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function RootLayout() {
  return (
    <>
      <Stack screenOptions={{ headerStyle: { backgroundColor: '#1F4E8A' }, headerTintColor: '#fff' }} />
      <StatusBar style="light" />
    </>
  );
}`,
        language: 'typescript', fileType: 'page',
      },
      {
        filePath: 'mobile/app/(tabs)/index.tsx',
        fileName: 'index.tsx',
        content: `import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>${projectName}</Text>
        <Text style={styles.subtitle}>Built with NeuraFix 🚀</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a' },
  content:   { padding: 24 },
  title:     { fontSize: 28, fontWeight: '800', color: '#fff', marginBottom: 8 },
  subtitle:  { fontSize: 16, color: '#64748b' },
});`,
        language: 'typescript', fileType: 'page',
      },
      {
        filePath: 'mobile/app/(tabs)/_layout.tsx',
        fileName: '_layout.tsx',
        content: `import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

export default function TabLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: '#1F4E8A', tabBarStyle: { backgroundColor: '#1e293b' }, headerShown: false }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color }) => <Ionicons name="home" size={24} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color }) => <Ionicons name="person" size={24} color={color} /> }} />
    </Tabs>
  );
}`,
        language: 'typescript', fileType: 'page',
      },
    ];
  }
}

export const mobileAgent = new MobileAgent();
