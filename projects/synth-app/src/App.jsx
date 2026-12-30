import React, { useState, useEffect, useRef } from 'react';

const App = () => {
    const audioContext = useRef(null);
    const mediaRecorder = useRef(null);
    const recordedChunks = useRef([]);
    const audioDestination = useRef(null);
    const oscillators = useRef({});

    const [isLoading, setIsLoading] = useState(true);
    const [octaves, setOctaves] = useState(3);
    const [selectedScale, setSelectedScale] = useState('chromatic');
    const [sustain, setSustain] = useState(0.5);
    const [reverb, setReverb] = useState(0.3);
    const [isRecording, setIsRecording] = useState(false);
    const [recordedAudioUrl, setRecordedAudioUrl] = useState(null);

    const scales = {
        chromatic: {
            name: 'Chromatic',
            description: 'All twelve semitones in Western music',
            intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
        },
        mbira: {
            name: 'Mbira',
            description: 'A tuning from an African N\'Gundi Mbira instrument (thumb piano)',
            intervals: [0, 2, 4, 7, 9]
        },
        olympos: {
            name: 'Olympos',
            description: 'Scale of an ancient Greek flutist Olympos, 6th century BC',
            intervals: [0, 2, 5, 7, 10]
        }
    };

    useEffect(() => {
        const initAudio = async () => {
            try {
                audioContext.current = new (window.AudioContext || window.webkitAudioContext)();
                audioDestination.current = audioContext.current.createMediaStreamDestination();

                // Initialize MediaRecorder
                mediaRecorder.current = new MediaRecorder(audioDestination.current.stream);

                mediaRecorder.current.ondataavailable = (e) => {
                    if (e.data.size > 0) {
                        recordedChunks.current.push(e.data);
                    }
                };

                mediaRecorder.current.onstop = () => {
                    const blob = new Blob(recordedChunks.current, { type: 'audio/webm' });
                    const url = URL.createObjectURL(blob);
                    setRecordedAudioUrl(url);
                    recordedChunks.current = [];
                };

                setIsLoading(false);
            } catch (error) {
                console.error('Error initializing audio:', error);
            }
        };

        initAudio();

        return () => {
            if (audioContext.current) {
                audioContext.current.close();
            }
        };
    }, []);

    const startRecording = () => {
        recordedChunks.current = [];
        mediaRecorder.current.start();
        setIsRecording(true);
    };

    const stopRecording = () => {
        mediaRecorder.current.stop();
        setIsRecording(false);
    };

    const createOscillator = (frequency) => {
        if (!audioContext.current) return null;

        const oscillator = audioContext.current.createOscillator();
        const gainNode = audioContext.current.createGain();
        const reverbNode = audioContext.current.createConvolver();

        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, audioContext.current.currentTime);

        gainNode.gain.setValueAtTime(0, audioContext.current.currentTime);
        gainNode.gain.linearRampToValueAtTime(0.5, audioContext.current.currentTime + 0.1);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.current.currentTime + sustain + 0.5);

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.current.destination);
        gainNode.connect(audioDestination.current); // Connect to recording destination

        oscillator.start();
        return { oscillator, gainNode };
    };

    const playNote = (note) => {
        const baseNote = note % 12;
        if (!scales[selectedScale].intervals.includes(baseNote)) {
            return;
        }

        const frequency = 440 * Math.pow(2, note / 12);
        if (!oscillators.current[note]) {
            oscillators.current[note] = createOscillator(frequency);
        }
    };

    const stopNote = (note) => {
        if (oscillators.current[note]) {
            oscillators.current[note].gainNode.gain.exponentialRampToValueAtTime(
                0.001,
                audioContext.current.currentTime + 0.1
            );
            setTimeout(() => {
                if (oscillators.current[note]) {
                    oscillators.current[note].oscillator.stop();
                    delete oscillators.current[note];
                }
            }, 100);
        }
    };

    if (isLoading) {
        return (
            <p className="syn-loading">Loading Synth...</p>
        );
    }

    return (
        <div className="syn">
            <div className="syn-inner">
                <div className="syn-cols">
                    <div className="syn-left">
                        <div className="syn-box">
                            <h2 className="syn-title">Harp</h2>
                            <div
                                className="syn-keys"
                                onMouseLeave={() => {
                                    // Stop all playing notes when mouse leaves the keyboard area
                                    Object.keys(oscillators.current).forEach(note => stopNote(parseInt(note)));
                                }}
                            >
                                {Array.from({ length: 12 * octaves }, (_, i) => (
                                    <button
                                        key={i}
                                        className={`syn-key${scales[selectedScale].intervals.includes(i % 12) ? '' : ' is-off'}`}
                                        onMouseDown={() => playNote(i)}
                                        onMouseUp={() => stopNote(i)}
                                        onMouseEnter={(e) => {
                                            // Play note when dragging (mouse down) over keys
                                            if (e.buttons === 1) { // Left mouse button is pressed
                                                playNote(i);
                                            }
                                        }}
                                        onMouseLeave={() => stopNote(i)}
                                        onTouchStart={(e) => {
                                            e.preventDefault(); // Prevent default touch behavior
                                            playNote(i);
                                        }}
                                        onTouchEnd={(e) => {
                                            e.preventDefault();
                                            stopNote(i);
                                        }}
                                        onTouchMove={(e) => {
                                            e.preventDefault();
                                            // Get touch position and find key under touch
                                            const touch = e.touches[0];
                                            const element = document.elementFromPoint(touch.clientX, touch.clientY);
                                            if (element && element.dataset.noteId) {
                                                const noteId = parseInt(element.dataset.noteId);
                                                if (!oscillators.current[noteId]) {
                                                    playNote(noteId);
                                                }
                                            }
                                        }}
                                        data-note-id={i} // Add data attribute for touch detection
                                    />
                                ))}
                            </div>
                        </div>
                    </div>

                    <div className="syn-box">
                        <h2 className="syn-title">Controls</h2>

                        <div className="syn-row">
                            <label className="syn-label">Scale</label>
                            <select
                                className="syn-select"
                                value={selectedScale}
                                onChange={(e) => setSelectedScale(e.target.value)}
                            >
                                {Object.entries(scales).map(([key, scale]) => (
                                    <option key={key} value={key}>{scale.name}</option>
                                ))}
                            </select>
                            <p className="syn-note">
                                {scales[selectedScale].description}
                            </p>
                        </div>

                        <div className="syn-row">
                            <label className="syn-label">Octaves: {octaves}</label>
                            <input
                                type="range"
                                min="1"
                                max="5"
                                value={octaves}
                                onChange={(e) => setOctaves(parseInt(e.target.value))}
                                className="syn-range"
                            />
                        </div>

                        <div className="syn-row">
                            <label className="syn-label">Sustain: {sustain.toFixed(1)}</label>
                            <input
                                type="range"
                                min="0"
                                max="2"
                                step="0.1"
                                value={sustain}
                                onChange={(e) => setSustain(parseFloat(e.target.value))}
                                className="syn-range"
                            />
                        </div>

                        <div className="syn-row">
                            <label className="syn-label">Reverb: {reverb.toFixed(1)}</label>
                            <input
                                type="range"
                                min="0"
                                max="1"
                                step="0.1"
                                value={reverb}
                                onChange={(e) => setReverb(parseFloat(e.target.value))}
                                className="syn-range"
                            />
                        </div>
                    </div>
                </div>
                <nav className="syn-actions">
                    <div className="syn-actions-row">
                        <button
                            onClick={isRecording ? stopRecording : startRecording}
                            className={`syn-btn${isRecording ? ' is-rec' : ''}`}
                        >
                            {isRecording ? 'Stop Recording' : 'Record'}
                        </button>
                    </div>
                </nav>

                {recordedAudioUrl && (
                    <div className="syn-box syn-recorded">
                        <h2 className="syn-title">Recorded Audio</h2>
                        <audio controls src={recordedAudioUrl} className="syn-audio" />
                        <button
                            onClick={() => {
                                const a = document.createElement('a');
                                a.href = recordedAudioUrl;
                                a.download = 'synth-recording.webm';
                                a.click();
                            }}
                            className="syn-btn"
                        >
                            Download Recording
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default App;