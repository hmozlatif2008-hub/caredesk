<?php

return [
    'conversation_provider' => env('AI_CONVERSATION_PROVIDER'),
    'voice_provider' => env('VOICE_PROVIDER'),
    'speech_to_text_provider' => env('SPEECH_TO_TEXT_PROVIDER'),
    'text_to_speech_provider' => env('TEXT_TO_SPEECH_PROVIDER'),
    // Provider values remain unset until an actual service is configured.
];
