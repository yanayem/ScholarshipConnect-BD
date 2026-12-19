import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { apiService } from '../services/api';

function Details({ item, heading }) {
  return <View style={{ flex: 1 }}>
    <Text style={{ fontWeight: 'bold', color: '#0f766e' }}>{heading}</Text>
    <Text>{item.title}</Text>
    <Text>{item.provider || 'Provider unknown'}</Text>
    <Text>Deadline {item.deadline || 'unknown'}</Text>
    <Text selectable>{item.official_link}</Text>
  </View>;
}

export default function DuplicateCheck({ entry, review = false }) {
  const [open, setOpen] = useState(!review);
  const [message, setMessage] = useState('');
  const [matches, setMatches] = useState([]);
  const { id, title, provider, official_link, deadline } = entry;
  useEffect(() => {
    setMatches([]);
    setMessage('');
    if (!open || !title?.trim()) return;
    let current = true;
    setMessage('Checking existing scholarships…');
    const timer = setTimeout(async () => {
      try {
        const res = await apiService.checkDuplicates({ id, title, provider, official_link, deadline });
        if (!current) return;
        if (!res.ok) throw new Error();
        setMatches(res.data.matches);
        const mode = res.data.mode === 'multilingual' ? 'Multilingual + rules' : 'Rule check';
        setMessage(mode + (res.data.matches.length ? ' · Review possible duplicates' : ' · No matches found'));
      } catch {
        if (current) setMessage('Comparison unavailable. Exact matches are checked again at submission.');
      }
    }, review ? 0 : 550);
    return () => { current = false; clearTimeout(timer); };
  }, [id, title, provider, official_link, deadline, open, review]);
  if (!review && !message) return null;
  return <View style={{ backgroundColor: '#f0fdfa', padding: 12, gap: 8 }}>
    {review && <Pressable onPress={() => setOpen(!open)}>
      <Text style={{ color: '#0f766e', fontWeight: 'bold' }}>{open ? 'Hide comparison' : 'Compare duplicates'}</Text>
    </Pressable>}
    {open && <Text accessibilityLiveRegion="polite">{message}</Text>}
    {open && matches.map(item => <View key={item.id} style={{ gap: 5 }}>
      <Text style={{ color: '#92400e' }}>{item.reason} · {item.status}
        {item.exact && item.status === 'active' ? ' · Already published' : ' · Check manually'}</Text>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {review && <Details item={entry} heading="Submitted" />}
        <Details item={item} heading="Existing" />
      </View>
    </View>)}
  </View>;
}
