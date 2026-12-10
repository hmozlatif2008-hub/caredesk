<?php

namespace App\Contracts\Voice;

interface TextToSpeechProvider
{
    public function synthesize(string $text, string $voice, string $language): string;
}
