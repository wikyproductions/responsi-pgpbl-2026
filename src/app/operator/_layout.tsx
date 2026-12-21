import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { COLORS, FONTS } from '../../constants/theme'
import { useReports } from '../../lib/useReports'

export default function OperatorTabsLayout() {
  const insets = useSafeAreaInsets()
  const bottomInset = Math.max(insets.bottom, 10)
  const { reports } = useReports()

  const waitingCount = useMemo(
    () => reports.filter((item) => item.status === 'menunggu').length,
    [reports]
  )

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
              <View style={[styles.pill, focused && styles.pillActive]}>
                <Ionicons
                  name={focused ? 'map' : 'map-outline'}
                  size={20}
                  color={focused ? COLORS.primary : COLORS.textSecondary}
                />
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="queue"
          options={{
            title: 'Antrean',
            tabBarIcon: ({ focused }) => (
              <View style={[styles.pill, focused && styles.pillActive]}>
                <Ionicons
                  name={focused ? 'file-tray' : 'file-tray-outline'}
                  size={20}
                  color={focused ? COLORS.primary : COLORS.textSecondary}
                />
                {waitingCount > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {waitingCount > 99 ? '99+' : waitingCount}
                    </Text>
                  </View>
                ) : null}
              </View>
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Profil',
            tabBarIcon: ({ focused }) => (
              <View style={[styles.pill, focused && styles.pillActive]}>
                <Ionicons
                  name={focused ? 'person' : 'person-outline'}
                  size={20}
                  color={focused ? COLORS.primary : COLORS.textSecondary}
                />
              </View>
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
  badge: {
    position: 'absolute',
    top: -4,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: '#C81E1E',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  badgeText: {
    fontFamily: FONTS.bodyBold,
    fontSize: 10,
    color: COLORS.surface,
    lineHeight: 12,
  },
})