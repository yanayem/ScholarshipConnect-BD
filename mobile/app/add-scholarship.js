import DuplicateCheck from "../components/DuplicateCheck";
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TextInput, Pressable, KeyboardAvoidingView,
  Platform, Alert, Modal, TouchableOpacity, Image,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { theme } from '../theme';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Calendar } from 'react-native-calendars';
import * as ImagePicker from 'expo-image-picker';

import { apiService } from '../services/api';
import { useToast } from '../components/Toast';

const InputField = ({ label, value, onChangeText, name, placeholder, multiline = false, numberOfLines = 1, keyboardType = 'default' }) => {
  const [isFocused, setIsFocused] = useState(false);
  return (
    <View style={styles.inputContainer}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          multiline && styles.textArea,
          isFocused && styles.inputFocused
        ]}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.placeholder}
        value={value}
        onChangeText={(text) => onChangeText(name, text)}
        multiline={multiline}
        numberOfLines={numberOfLines}
        keyboardType={keyboardType}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
      />
    </View>
  );
};

export default function AddScholarship() {
  const router = useRouter();
  const { showToast, ToastComponent } = useToast();
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isDeadlineFocused, setIsDeadlineFocused] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    provider: '',
    country: '',
    amount: '',
    category: '',
    level: '',
    field: '',
    min_cgpa: '',
    deadline: '',
    description: '',
    eligibility: '',
    official_link: '',
    image_url: '',
  });
  const [rawText, setRawText] = useState('');
  const [aiExtracting, setAiExtracting] = useState(false);

  const handleAiExtract = async () => {
    if (!rawText.trim()) {
      showToast('Please paste scholarship circular text', 'info');
      return;
    }
    setAiExtracting(true);
    try {
      const res = await apiService.aiExtractScholarship(rawText);
      if (res.ok && res.data?.scholarship) {
        const s = res.data.scholarship;
        setFormData({
          title: s.title || '',
          provider: s.provider || '',
          country: s.country || '',
          amount: s.amount || '',
          category: s.category || '',
          level: s.level || '',
          field: s.field || '',
          min_cgpa: s.min_cgpa ? String(s.min_cgpa) : '',
          deadline: s.deadline || '',
          description: s.description || '',
          eligibility: s.eligibility || '',
          official_link: s.official_link || '',
          image_url: s.image_url || '',
        });
        showToast('Form auto-filled by AI!', 'success');
      } else {
        showToast(res.data?.error || 'AI Extraction failed', 'error');
      }
    } catch (err) {
      showToast('Network error during AI extraction', 'error');
    } finally {
      setAiExtracting(false);
    }
  };

  const handleInputChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled) {
      setSelectedImage(result.assets[0]);
    }
  };

  const handleSubmit = async () => {
    if (!formData.title || !formData.deadline) {
      Alert.alert('Error', 'Please fill in all required fields (Title and Deadline)');
      return;
    }
    try {
      const data = new FormData();

      // Add all text fields to FormData, skipping empty ones
      Object.keys(formData).forEach(key => {
        const value = formData[key];
        if (value !== '' && value !== null && value !== undefined) {
          // Send all numeric-looking data as strings to handle precision/empty values gracefully in backend
          data.append(key, value.toString());
        }
      });

      // Add image if selected
      if (selectedImage) {
        if (Platform.OS === 'web') {
          try {
            const response = await fetch(selectedImage.uri);
            const blob = await response.blob();

            console.log(`[Web Image] Blob size: ${blob.size}, type: ${blob.type}`);

            if (blob.size === 0) {
              throw new Error('Selected image is empty.');
            }

            const fileName = selectedImage.fileName || 'scholarship_image.jpg';
            const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });
            data.append('image', file);
          } catch (fetchError) {
            console.error('[Web Image Fetch Error]', fetchError);
            Alert.alert('Image Error', 'Failed to process the selected image. Please try another one.');
            return;
          }
        } else {
          data.append('image', {
            uri: Platform.OS === 'ios' ? selectedImage.uri.replace('file://', '') : selectedImage.uri,
            name: 'scholarship_image.jpg',
            type: 'image/jpeg',
          });
        }
      }

      const res = await apiService.addScholarship(data);
      if (res.ok) {
        showToast('Scholarship submitted for review!', 'success');

        const isStaff = await apiService.isStaff();

        setTimeout(() => {
          if (isStaff) {
            router.replace('/admin/scholarships');
          } else {
            router.replace('/(tabs)/scholarships');
          }
        }, 1500);
      } else {
        let errorMsg = 'Failed to submit scholarship';
        if (res.data) {
          if (typeof res.data === 'object') {
            errorMsg = Object.entries(res.data)
              .map(([key, val]) => `${key}: ${Array.isArray(val) ? val.join(', ') : val}`)
              .join('\n');
          } else {
            errorMsg = res.data.toString();
          }
        }
        showToast(errorMsg, 'error');
      }
    } catch (error) {
      console.error(error);
      showToast('An unexpected error occurred', 'error');
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/scholarships');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={handleBack} style={styles.backButton}>
            <MaterialIcons name="arrow-back" size={24} color={theme.colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Submit Scholarship</Text>
        </View>

        <Animated.View
          entering={FadeInDown.duration(600)}
          style={styles.formCard}
        >
          <Text style={styles.aiSub}>Earn 200 points per unique scholarship approved by staff. Confirmed fake or incorrect submissions cost 300 points, even below zero. Duplicates earn zero. Redeem 1,000 points for 7 days of Pro AI.</Text>
          {/* AI Smart Extract Box */}
          <View style={styles.aiBox}>
            <View style={styles.aiHeader}>
              <MaterialIcons name="auto-awesome" size={20} color="#0D9488" />
              <Text style={styles.aiTitle}>Smart AI Auto-Fill</Text>
            </View>
            <Text style={styles.aiSub}>Paste circular text to auto-fill form fields instantly</Text>
            <TextInput
              style={styles.aiInput}
              placeholder="Paste raw scholarship text or details..."
              placeholderTextColor={theme.colors.placeholder}
              value={rawText}
              onChangeText={setRawText}
              multiline
              numberOfLines={3}
            />
            <Pressable
              style={({ pressed }) => [
                styles.aiButton,
                (aiExtracting || !rawText.trim()) && { opacity: 0.5 },
                pressed && { backgroundColor: '#0F766E' }
              ]}
              disabled={aiExtracting || !rawText.trim()}
              onPress={handleAiExtract}
            >
              <MaterialIcons name="psychology" size={16} color="#FFFFFF" />
              <Text style={styles.aiBtnText}>
                {aiExtracting ? 'Extracting with AI...' : 'Auto-Fill Form'}
              </Text>
            </Pressable>
          </View>

          <InputField
            label="Scholarship Title *"
            name="title"
            value={formData.title}
            onChangeText={handleInputChange}
            placeholder="e.g. MEXT Research Scholarship"
          />
          <InputField
            label="Provider"
            name="provider"
            value={formData.provider}
            onChangeText={handleInputChange}
            placeholder="e.g. Government of Japan"
          />

          <DuplicateCheck entry={formData} />
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Country"
                name="country"
                value={formData.country}
                onChangeText={handleInputChange}
                placeholder="e.g. Japan"
              />
            </View>
            <View style={{ width: theme.spacing.md }} />
            <View style={{ flex: 1 }}>
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Deadline *</Text>
                <View style={[
                  styles.dateInputWrapper,
                  isDeadlineFocused && styles.inputFocused
                ]}>
                  <TextInput
                    style={styles.dateInput}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={theme.colors.placeholder}
                    value={formData.deadline}
                    onChangeText={(text) => handleInputChange('deadline', text)}
                    editable={true}
                    onFocus={() => setIsDeadlineFocused(true)}
                    onBlur={() => setIsDeadlineFocused(false)}
                  />
                  <TouchableOpacity
                    onPress={() => setShowCalendar(true)}
                    style={styles.calendarIconBox}
                  >
                    <MaterialIcons name="event" size={22} color={theme.colors.primary} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>

          <Modal
            visible={showCalendar}
            transparent={true}
            animationType="slide"
            onRequestClose={() => setShowCalendar(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              activeOpacity={1}
              onPress={() => setShowCalendar(false)}
            >
              <View style={styles.calendarModalContent}>
                <View style={styles.calendarHeader}>
                  <Text style={styles.calendarHeaderTitle}>Select Deadline</Text>
                  <TouchableOpacity onPress={() => setShowCalendar(false)}>
                    <MaterialIcons name="close" size={24} color={theme.colors.textPrimary} />
                  </TouchableOpacity>
                </View>
                <Calendar
                  onDayPress={(day) => {
                    handleInputChange('deadline', day.dateString);
                    setShowCalendar(false);
                  }}
                  markedDates={{
                    [formData.deadline]: { selected: true, selectedColor: theme.colors.primary }
                  }}
                  theme={{
                    todayTextColor: theme.colors.primary,
                    selectedDayBackgroundColor: theme.colors.primary,
                    selectedDayTextColor: '#ffffff',
                    arrowColor: theme.colors.primary,
                    monthTextColor: theme.colors.heading,
                  }}
                />
              </View>
            </TouchableOpacity>
          </Modal>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Amount"
                name="amount"
                value={formData.amount}
                onChangeText={handleInputChange}
                placeholder="e.g. Full Tuition + Stipend"
              />
            </View>
            <View style={{ width: theme.spacing.md }} />
            <View style={{ flex: 1 }}>
              <InputField
                label="Category"
                name="category"
                value={formData.category}
                onChangeText={handleInputChange}
                placeholder="e.g. Research"
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <InputField
                label="Study Level"
                name="level"
                value={formData.level}
                onChangeText={handleInputChange}
                placeholder="e.g. Masters"
              />
            </View>
            <View style={{ width: theme.spacing.md }} />
            <View style={{ flex: 1 }}>
              <InputField
                label="Field of Study"
                name="field"
                value={formData.field}
                onChangeText={handleInputChange}
                placeholder="e.g. Computer Science"
              />
            </View>
          </View>

          <InputField
            label="Minimum CGPA Required"
            name="min_cgpa"
            value={formData.min_cgpa}
            onChangeText={handleInputChange}
            placeholder="e.g. 3.50 (Leave blank if none)"
            keyboardType="numeric"
          />

          <InputField
            label="Eligibility Criteria"
            name="eligibility"
            value={formData.eligibility}
            onChangeText={handleInputChange}
            placeholder="Outline requirements (GPA, Age, etc.)"
            multiline
            numberOfLines={4}
          />

          <InputField
            label="Official Website Link"
            name="official_link"
            value={formData.official_link}
            onChangeText={handleInputChange}
            placeholder="https://..."
          />

          <InputField
            label="Image URL (Optional)"
            name="image_url"
            value={formData.image_url}
            onChangeText={handleInputChange}
            placeholder="https://... (Fallback or Logo URL)"
          />

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Upload Banner Image</Text>
            <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
              {selectedImage ? (
                <Image source={{ uri: selectedImage.uri }} style={styles.previewImage} />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <MaterialIcons name="add-a-photo" size={32} color={theme.colors.primary} />
                  <Text style={styles.imagePickerText}>Select Scholarship Poster</Text>
                </View>
              )}
            </TouchableOpacity>
            {selectedImage && (
              <TouchableOpacity onPress={() => setSelectedImage(null)} style={styles.removeImgBtn}>
                <Text style={styles.removeImgText}>Remove Image</Text>
              </TouchableOpacity>
            )}
          </View>

          <InputField
            label="Description"
            name="description"
            value={formData.description}
            onChangeText={handleInputChange}
            placeholder="Detailed scholarship information"
            multiline
            numberOfLines={6}
          />

          <Pressable
            style={({ pressed }) => [
              styles.submitButton,
              pressed && { backgroundColor: theme.colors.primaryHover }
            ]}
            onPress={handleSubmit}
          >
            <Text style={styles.submitButtonText}>Submit Scholarship</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
      {ToastComponent}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    marginTop: Platform.OS === 'android' ? 10 : 0,
  },
  scrollContent: {
    padding: theme.spacing.lg,
    paddingTop: 30,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.md,
  },
  backButton: {
    padding: theme.spacing.sm,
    marginLeft: -theme.spacing.sm,
  },
  headerTitle: {
    fontSize: theme.typography.sizes.xxl,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.heading,
  },
  formCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.xl,
    ...theme.shadows.premium,
  },
  aiBox: {
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  aiTitle: {
    fontSize: 14,
    fontFamily: theme.typography.fontFamily.bold,
    color: '#0F766E',
  },
  aiSub: {
    fontSize: 11,
    color: '#0F766E',
    fontFamily: theme.typography.fontFamily.medium,
    marginBottom: 10,
    opacity: 0.8,
  },
  aiInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#99F6E4',
    borderRadius: 10,
    padding: 10,
    fontSize: 12,
    color: '#0F172A',
    minHeight: 60,
    textAlignVertical: 'top',
    marginBottom: 10,
  },
  aiButton: {
    backgroundColor: '#0D9488',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'flex-end',
  },
  aiBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: theme.typography.fontFamily.bold,
  },
  hintText: {
    fontSize: 12,
    color: theme.colors.textSecondary,
    fontFamily: theme.typography.fontFamily.medium,
    marginBottom: 20,
    fontStyle: 'italic',
  },
  inputContainer: {
    marginBottom: theme.spacing.lg,
  },
  label: {
    fontSize: theme.typography.sizes.sm,
    fontFamily: theme.typography.fontFamily.semiBold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing.xs,
  },
  input: {
    backgroundColor: theme.colors.background,
    borderWidth: 1.5,
    borderColor: 'transparent', // Default no visible border
    borderRadius: 20, // High rounded corners
    paddingHorizontal: theme.spacing.md,
    height: 52,
    fontSize: theme.typography.sizes.base,
    fontFamily: theme.typography.fontFamily.regular,
    color: theme.colors.textPrimary,
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      },
    }),
  },
  inputFocused: {
    borderColor: '#000000',
    borderWidth: 1.4, // Slightly bolder for better visibility
  },
  textArea: {
    height: 120,
    paddingTop: theme.spacing.md,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
  },
  dateInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: 20, // High rounded corners
    height: 52,
    overflow: 'hidden', // Ensure children (like icon box) stay inside
  },
  dateInput: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
    fontSize: theme.typography.sizes.base,
    fontFamily: theme.typography.fontFamily.regular,
    color: theme.colors.textPrimary,
    backgroundColor: 'transparent', // Ensure no background overlap
    borderWidth: 0, // Remove default borders
    ...Platform.select({
      web: {
        outlineStyle: 'none',
      },
    }),
  },
  calendarIconBox: {
    width: 50,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(42, 157, 143, 0.08)', // Slightly darker tint for contrast
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(0,0,0,0.05)',
  },
  submitButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.md,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing.md,
  },
  submitButtonText: {
    color: 'white',
    fontSize: theme.typography.sizes.base,
    fontFamily: theme.typography.fontFamily.bold,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.lg,
  },
  calendarModalContent: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing.lg,
    width: '100%',
    maxWidth: 400,
    ...theme.shadows.premium,
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  calendarHeaderTitle: {
    fontSize: theme.typography.sizes.lg,
    fontFamily: theme.typography.fontFamily.bold,
    color: theme.colors.heading,
  },
  imagePicker: {
    height: 180,
    backgroundColor: theme.colors.background,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginTop: 5,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  imagePlaceholder: {
    alignItems: 'center',
    gap: 8,
  },
  imagePickerText: {
    color: theme.colors.primary,
    fontSize: 14,
    fontFamily: theme.typography.fontFamily.medium,
  },
  removeImgBtn: {
    marginTop: 8,
    alignSelf: 'flex-end',
  },
  removeImgText: {
    color: theme.colors.error,
    fontSize: 12,
    fontWeight: 'bold',
  }
});
