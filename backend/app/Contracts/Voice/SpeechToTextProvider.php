<?php

namespace App\Contracts\Voice;

interface SpeechToTextProvider
{
    public function transcribe(string $privateStoragePath, ?string $language = null): array;
}
