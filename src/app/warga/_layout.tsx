import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { COLORS, FONTS } from '../../constants/theme'

function TabIconPill({
  focused,
  name,
  outlineName,
}: {
  focused: boolean
  name: 'map' | 'add-circle' | 'time' | 'person'
  outlineName:
    | 'map-outline'
    | 'add-circle-outline'
    | 'time-outline'
    | 'person-outline'
}) {
  return (
    <View style={[styles.pill, focused && styles.pillActive]}>
      <Ionicons
        name={focused ? name : outlineName}
        size={20}
        color={focused ? COLORS.primary : COLORS.textSecondary}
      />
    </View>
  )
}

export default function WargaTabsLayout() {
  const insets = useSafeAreaInsets()
  const bottomInset = Math.max(insets.bottom, 10)

  return (
    <>
      <StatusBar style="dark" />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: COLORS.primary,
          tabBarInactiveTintColor: COLORS.textSecondary,
          tabBarStyle: [
            styles.tabBar,
            {
              height: 62 + bottomInset,
              paddingBottom: bottomInset,
            },
          ],
          tabBarLabelStyle: styles.tabLabel,
          tabBarItemStyle: styles.tabItem,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Peta',
            tabBarIcon: ({ focused }) => (
              <TabIconPill
                focused={focused}
                name="map"
                outlineName="map-outline"
              />
            ),
          }}
        />
        <Tabs.Screen
          name="create"
          options={{
            title: 'Lapor',
            tabBarIcon: ({ focused }) => (
              <TabIconPill
                focused={focused}
                name="add-circle"
                outlineName="add-circle-outline"
              />
            ),
          }}
        />
        <Tabs.Screen
          name="my-reports"
          options={{
            title: 'Riwayat',
            tabBarIcon: ({ focused }) => (
              <TabIconPill
                focused={focused}
                name="time"
                outlineName="time-outline"
              />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profil',
            tabBarIcon: ({ focused }) => (
              <TabIconPill
                focused={focused}
                name="person"
                outlineName="person-outline"
              />
            ),
          }}
        />
      </Tabs>
    </>
  )
}

const styles = StyleSheet.create({
  tabBar: {
    paddingTop: 6,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  tabItem: {
    paddingVertical: 2,
  },
  tabLabel: {
    fontFamily: FONTS.bodySemiBold,
    fontSize: 11,
    marginTop: 2,
  },
  pill: {
    width: 52,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: COLORS.accent,
  },
})