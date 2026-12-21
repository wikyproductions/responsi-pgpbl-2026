import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'
import { StyleSheet, View } from 'react-native'
import { COLORS } from '../constants/theme'

interface BrandPinLogoProps {
  size?: number
}

export function BrandPinLogo({ size = 28 }: BrandPinLogoProps) {
  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Ionicons name="location" size={size} color={COLORS.primary} />
      <View
        style={[
          styles.innerDot,
          {
            width: size * 0.52,
            height: size * 0.52,
            borderRadius: (size * 0.52) / 2,
            top: size * 0.14,
          },
        ]}
      >
        <MaterialCommunityIcons
          name="tree"
          size={size * 0.34}
          color={COLORS.primary}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerDot: {
    position: 'absolute',
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
})