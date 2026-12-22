import React from 'react';
import { useSearchParams } from 'react-router-dom';
import Navigation from '../components/Navigation';
import Footer from '../components/Footer';
import GitHubConnect from '../components/GitHubConnect';
import ContributorCard from '../components/ContributorCard';
import { SparkProjectSubmission } from '../components/SparkProjectSubmission';
import { useLanguage } from '../contexts/LanguageContext';

const ContributionStats: React.FC = () => {
  const { t, language } = useLanguage();
  const [params, setParams] = useSearchParams();

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navigation />
      
      <main className="flex-grow pt-20 pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">
              {t('nav.devStats')}
            </h1>
          </div>
          {!params.get('contributor') && <div className="mb-5 max-w-3xl">
            <SparkProjectSubmission login="" zh={language === 'zh-CN'} initiallyOpen={params.get('addSpark') === '1'}
              onVerified={(login) => setParams({ contributor: login, addSpark: '1' }, { preventScrollReset: true })} />
          </div>}
          
          <GitHubConnect />
          <ContributorCard />
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default ContributionStats;
